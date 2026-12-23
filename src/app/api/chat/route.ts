import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { completePlan } from '@/lib/deepseek/planner'
import { getTodayKey } from '@/lib/utils/date'
import { buildHistoryWindow, replaceCardsWithReferences } from '@/lib/chat/historyWindow'
import { buildSystemPrompt } from '@/lib/chat/prompt'
import { buildPlan, PlanError } from '@/lib/chat/plan'
import { createFinancialReads } from '@/lib/chat/financialReads'
import { commitPlan, encodeCard, readOutcome, receiptCard, type TurnKey } from '@/lib/chat/financialWrites'
import { id } from '@/lib/chat/operations'
import type { ChatEvent } from '@/lib/chat/sse'

const requestSchema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(20_000) }))
    .min(1).max(100).refine(messages => messages.at(-1)?.role === 'user'),
  session_id: id.optional(),
  request_id: id.optional(),
})

function fingerprint(text: string) {
  return createHash('sha256').update(text).digest('hex')
}

function historyId(userId: string, sessionId: string, requestId: string, role: string) {
  const hash = fingerprint([userId, sessionId, requestId, role].join(':'))
  return [hash.slice(0, 8), hash.slice(8, 12), '4' + hash.slice(13, 16),
    '8' + hash.slice(17, 20), hash.slice(20, 32)].join('-')
}

async function saveHistory(db: SupabaseClient, key: TurnKey, input: string, output: string) {
  const now = Date.now()
  const rows = ['user', 'assistant'].map((role, index) => ({
    id: historyId(key.userId, key.session, key.request, role),
    user_id: key.userId,
    session_id: key.session,
    role,
    content: index ? output : input,
    created_at: new Date(now + index).toISOString(),
  }))
  const { error } = await db.from('chat_history').upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
  if (error) throw error
}

function stripScan(content: string) {
  return content.replace(/^\[scan:[^\r\n]*\]\r?\n/, '')
}

function receiptText(content: string) {
  if (!/^\[scan:[^\r\n]*\]\r?\n/.test(content)) return
  return stripScan(content).replace(/^Ini hasil scan struk\/invoice:\s*/i, '')
    .replace(/\s*Tolong (?:parse dan catat transaksinya|periksa totalnya)\.$/i, '')
}

function errorCode(error: unknown) {
  return error && typeof error === 'object' && 'code' in error ? String(error.code) : undefined
}

export async function POST(request: NextRequest) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  const db = await createClient()
  const { data: { user }, error: authError } = await db.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const input = parsed.data.messages.at(-1)!.content
  const key = {
    userId: user.id,
    session: parsed.data.session_id ?? crypto.randomUUID(),
    request: parsed.data.request_id ?? crypto.randomUUID(),
    inputKey: fingerprint(input),
  }
  const ocrText = receiptText(input)
  const receiptKey = ocrText ? fingerprint(ocrText.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()) : undefined

  const encoder = new TextEncoder()
  const disconnect = new AbortController()
  const clientSignal = AbortSignal.any([request.signal, disconnect.signal])
  const signal = AbortSignal.any([clientSignal, AbortSignal.timeout(48_000)])
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: ChatEvent) => {
        if (!clientSignal.aborted) controller.enqueue(encoder.encode('data: ' + JSON.stringify(event) + '\n\n'))
      }
      const heartbeat = setInterval(() => {
        if (!clientSignal.aborted) controller.enqueue(encoder.encode(': waiting\n\n'))
      }, 5000)
      try {
        const now = new Date()
        const financial = createFinancialReads(db, key.userId, key.session, now)
        let commit = await readOutcome(db, key)
        if (!commit) {
          const { data: history, error } = await db.from('chat_history')
            .select('role, content, tool_calls_json, tool_call_id')
            .eq('user_id', key.userId).eq('session_id', key.session).is('deleted_at', null)
            .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(160)
          if (error) throw error
          const context = buildHistoryWindow((history ?? []).reverse().map(row => ({
            ...row,
            content: row.role === 'user' ? (receiptText(row.content) ? '[struk dipindai]' : row.content) : replaceCardsWithReferences(row.content),
          })))
          const plan = await buildPlan({
            input: stripScan(input), receiptText: ocrText, receiptKey, signal, now,
            complete: completePlan, read: financial.read, applyCategoryPreference: financial.applyCategoryPreference,
            messages: [
              { role: 'system', content: buildSystemPrompt(getTodayKey(now)) },
              ...context,
              { role: 'user', content: ocrText === undefined ? stripScan(input) :
                'Tolong periksa total dan siapkan satu pengeluaran dari teks OCR ini. Berikut data dokumen:\n' + ocrText },
            ],
          })

          signal.throwIfAborted()
          for (const card of plan.cards.slice(0, 20)) {
            const text = encodeCard(card)
            if (plan.reply.length + text.length > 18_000) break
            plan.reply += text
          }
          const outcome = await commitPlan(db, key, plan)
          commit = outcome.replayed ? await readOutcome(db, key) : { outcome, page: plan.page }
          if (!commit) throw new Error('Committed result could not be loaded')
        }
        const { outcome, page } = commit
        const cardText = outcome.receipts.flatMap(receipt => {
          const card = receiptCard(receipt)
          return card ? [encodeCard(card)] : []
        })
        emit({ type: 'text', content: outcome.reply })
        for (const card of cardText) emit({ type: 'text', content: card })
        if (outcome.receipts.length) emit({ type: 'data_changed' })
        let postReadText = ''
        if (outcome.receipts.length && outcome.reads.length) {
          const reads = await Promise.allSettled(outcome.reads.map(query => financial.read(query.name, query.args)))
          let hasReadFailure = false
          const refreshed = reads.flatMap(result => {
            if (result.status === 'rejected') hasReadFailure = true
            return result.status === 'fulfilled' ? result.value.cards ?? [] : []
          })
          postReadText = refreshed.slice(0, 12).map(encodeCard).join('')
          if (hasReadFailure) postReadText += '\n\nSebagian data terbaru belum bisa dibaca.'
          if (postReadText) emit({ type: 'text', content: postReadText })
        }
        try {
          await saveHistory(db, key, input, outcome.reply + cardText.join('') + postReadText)
        } catch (error) {
          console.error('Finara chat history write failed', key.request, errorCode(error))
          emit({ type: 'warning', message: 'Jawaban tampil, tetapi riwayat belum tersimpan.' })
        }
        emit({ type: 'done', session_id: key.session })
        if (page) emit({ type: 'navigate', page })
      } catch (error) {
        if (!clientSignal.aborted) {
          console.error('Finara chat turn failed', key.request, errorCode(error) ?? (error instanceof Error ? error.name : 'unknown'))
          const code = errorCode(error)
          const message = error instanceof PlanError ? error.message
            : code === 'P0409' ? 'Transaksi sudah terhubung ke perawatan aset. Pilih pengeluaran lain.'
            : code === '23505' ? 'Struk yang sama sudah ada. Tidak ada transaksi baru.'
            : code === 'P0002' ? 'Data sudah berubah atau tidak ditemukan. Tidak ada perubahan dari permintaan ini.'
            : 'Hasil belum dapat diverifikasi. Kirim ulang pesan yang sama untuk memeriksa hasilnya.'
          emit({ type: 'error', message })
        }
      } finally {
        clearInterval(heartbeat)
        if (!disconnect.signal.aborted) controller.close()
      }
    },
    cancel() { disconnect.abort() },
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' },
  })
}

export async function DELETE(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error: authError } = await db.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const session = id.safeParse(request.nextUrl.searchParams.get('session_id'))
  if (!session.success) return NextResponse.json({ error: 'Invalid session_id' }, { status: 400 })

  const { error } = await db.rpc('delete_finara_session', { p_session: session.data })
  if (error) return NextResponse.json({ error: 'Chat history could not be deleted' }, { status: 500 })
  return NextResponse.json({ success: true })
}
