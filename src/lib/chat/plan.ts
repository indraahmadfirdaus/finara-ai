import type OpenAI from 'openai'
import { z } from 'zod'
import { navigation, isWriteName, parseOperation, turnEnvelope, type Operation } from './operations.ts'
import { explicitAmounts } from './explicitAmounts.ts'
import { reconcileReceipt } from './receipt.ts'
import { formatIDR } from '../utils/currency.ts'
import { getTodayKey } from '../utils/date.ts'
import { ASSET_TYPES, getMaintenanceOptions, type AssetType } from '../assets/categories.ts'
import type { Card, ReadResult } from './financialReads.ts'

const MAX_ROUNDS = 6
const MAX_CALLS = 24
const MAX_WRITES = 20

export type ModelMessage = OpenAI.Chat.ChatCompletionMessageParam

export type ModelCall = { id: string; name: string; args: string }
export type Provider = (messages: ModelMessage[], signal: AbortSignal) => Promise<{ text: string; calls: ModelCall[] }>
export type PlanOperation = Operation & { expected?: Record<string, unknown> }
export type Plan = {
  mode: 'execute' | 'propose' | 'confirm' | 'cancel'
  operations: PlanOperation[]
  reply: string
  cards: Card[]
  readCalls: { name: string; args: unknown }[]
  page?: z.infer<typeof navigation>
}
const noWrites = (reply: string): Plan => ({ mode: 'execute', operations: [], reply, cards: [], readCalls: [] })

const CONFIRM = /^(?:ya|iya|yap|yes|oke|ok|setuju|konfirmasi|lanjut|lanjutkan|ya[, ]+(?:lanjut|catat|hapus|simpan))[.!]?$/i
const CANCEL = /^(?:batal|batalkan|tidak|nggak jadi|ga jadi|gak jadi|jangan lanjut)[.!]?$/i

const WRITE_CLAIM = /(?:\b(?:sudah|udah|telah|berhasil)\s+(?:(?:aku|saya|kami)\s+)?(?:di\s*)?(?:catat|simpan|hapus|ubah|perbarui|lunasi|setor|tercatat|tersimpan|memperbarui|menghapus|mencatat|menyimpan|ditambahkan|dibuat)|\b(?:tercatat|tersimpan|terhapus|recorded|saved|deleted|updated)\b)/i
const MUTATION_REQUEST = /^(?:tolong\s+)?(?:catat|simpan|tambah(?:kan)?|hapus|edit|ubah|koreksi|setor|lunasi|batalkan|hubung(?:kan)?|tautkan)\b/i
const NON_ACTUAL = /^(?:tolong\s+)?(?:jangan|nggak usah|gak usah|ga usah|tidak perlu|seandainya|andaikan|misalnya|simulasikan)\b/i
const MUTATION_INTENTS = new Set(['record', 'correct'])
const targets = {
  update_transaction: 'transactions',
  delete_transaction: 'transactions',
  deposit_goal: 'goals',
  settle_debt: 'debts',
  update_asset_value: 'assets',
  delete_asset: 'assets',
  undo_transaction: 'operations',
} as const
const confirmTools = new Set(['delete_transaction', 'delete_asset', 'settle_debt', 'undo_transaction'])

export class PlanError extends Error {}

function stripCards(reply: string) {
  const fence = String.fromCharCode(96).repeat(3)
  return reply.replace(new RegExp(fence + 'card:[^\\n]*[\\s\\S]*?(?:' + fence + '|$)', 'gi'), '').trim()
}

function parseReply(text: string): unknown {
  try { return JSON.parse(text) } catch { return null }
}

function safeReply(text: string) {
  const reply = stripCards(text)
  return WRITE_CLAIM.test(reply) ? '' : reply
}

export async function buildPlan(options: {
  input: string
  receiptText?: string
  receiptKey?: string
  messages: ModelMessage[]
  read: (name: string, args: unknown) => Promise<ReadResult>
  applyCategoryPreference?: (operation: PlanOperation) => Promise<void>
  complete: Provider
  signal: AbortSignal
  now: Date
}): Promise<Plan> {
  const { input, receiptText, receiptKey, read, complete, signal, now } = options
  if (!receiptText && CONFIRM.test(input.trim())) return { ...noWrites('Tindakan terkonfirmasi.'), mode: 'confirm' }
  if (!receiptText && CANCEL.test(input.trim())) return { ...noWrites('Tindakan dibatalkan.'), mode: 'cancel' }
  const receipt = receiptText ? reconcileReceipt(receiptText) : undefined
  if (receipt && !receipt.ok) return noWrites('Total struk belum bisa diverifikasi. Periksa struk lalu ketik nominal yang benar sebelum mencatat.')

  const messages = [...options.messages]
  const operations: PlanOperation[] = []
  const readCalls: Plan['readCalls'] = []
  const cards: Card[] = []
  const resolved = new Map<string, Record<string, unknown>>()
  const failed = new Set<string>()
  let page: Plan['page']
  let callCount = 0

  for (let round = 0; round < MAX_ROUNDS; round++) {
    signal.throwIfAborted()
    const { text, calls } = await complete(messages, signal)
    if (!calls.length) {
      const envelope = turnEnvelope.safeParse(parseReply(text))
      if (!envelope.success) throw new PlanError('Rencana belum bisa diverifikasi. Tidak ada perubahan data.')
      const { intents, expected_writes, reply } = envelope.data
      const mutation = intents.some(intent => MUTATION_INTENTS.has(intent))
      const qualifiedAction = /\b(?:tapi|tetapi|namun)\s+(?:tolong\s+)?(?:catat|simpan|hapus|ubah|tambah)\b/i.test(input)
      const canWrite = mutation && !intents.includes('clarify') && (!NON_ACTUAL.test(input.trim()) || qualifiedAction)
      if (failed.size && (expected_writes || operations.length || mutation)) {
        throw new PlanError('Ada data atau rincian yang belum bisa diverifikasi. Tidak ada perubahan data.')
      }
      if (canWrite && receipt?.ok) {
        if (operations.length !== 1 || operations[0].name !== 'add_transaction' ||
            operations[0].args.type !== 'expense' || operations[0].args.amount !== receipt.total) {
          return noWrites('Total struk terbaca ' + formatIDR(receipt.total) + '. Ketik rincian transaksi yang ingin dicatat.')
        }
        operations[0].args.receipt_key = receiptKey
      }
      const explicit = !receipt && !intents.includes('negation') && !intents.includes('hypothetical') &&
        operations.every(op => op.name === 'add_transaction' ||
          (op.name === 'record_asset_maintenance' && !op.args.transaction_id)) ? explicitAmounts(input) : []
      const proposedAmounts = operations.map(op => op.args.amount)
      const amountMismatch = explicit.some(amount => {
        const index = proposedAmounts.indexOf(amount)
        if (index < 0) return true
        proposedAmounts.splice(index, 1)
        return false
      })
      if (canWrite && (expected_writes !== operations.length || !expected_writes || amountMismatch)) {
        throw new PlanError('Jumlah transaksi belum cocok dengan permintaan. Tidak ada perubahan data.')
      }
      if (canWrite && operations.length) {
        const repeatedExpense = operations.some(({ name, args }) => name === 'record_asset_maintenance' && !args.transaction_id &&
          operations.some(other => other.name === 'add_transaction' && other.args.type === 'expense' &&
            other.args.amount === args.amount && other.args.date === args.date &&
            String(other.args.note ?? '').toLowerCase() === String(args.note).toLowerCase()))
        if (repeatedExpense) throw new PlanError('Biaya yang sama muncul dua kali dalam rencana. Tidak ada perubahan data.')
        const confirmation = Boolean(receipt) || operations.some(op => confirmTools.has(op.name))
        const preferencesOnly = operations.every(op => op.name === 'remember_category')
        const details = operations.map(op => {
          const row = op.expected ?? op.args
          const label = [row.note, row.name, row.person, row.description, row.category, row.date]
            .filter(value => typeof value === 'string' && value).join(' · ')
          const nominal = typeof row.amount === 'number' ? formatIDR(row.amount) : ''
          return '- ' + [label, nominal].filter(Boolean).join(' · ')
        }).join('\n')
        const pending = receipt?.ok
          ? 'Total struk ' + formatIDR(receipt.total) + '. Periksa transaksi ini dan balas “ya” untuk mencatat.'
          : 'Periksa rincian ini dan balas “ya” untuk menjalankan tindakan, atau “batal”.'
        return {
          mode: confirmation ? 'propose' : 'execute', operations, cards: [],
          readCalls: intents.includes('query') || intents.includes('advice') ? readCalls : [], page,
          reply: confirmation ? pending + '\n' + details : preferencesOnly ? 'Preferensi kategori tersimpan.' : 'Selesai. Rincian dari data yang tersimpan ada di bawah.',
        }
      }
      const answer = failed.size && !readCalls.length && intents.includes('query')
        ? 'Data belum bisa dibaca. Coba lagi.' : safeReply(reply)
      if (operations.length || mutation || (!intents.includes('clarify') && MUTATION_REQUEST.test(input.trim()))) {
        return { ...noWrites(answer ? answer + '\n\nBelum ada perubahan data.' : 'Belum ada perubahan data.'), cards }
      }
      const partialWarning = failed.size && readCalls.length ? '\n\nSebagian data belum bisa dibaca.' : ''
      return { ...noWrites((answer || (cards.some(card => card.kind === 'maintenance')
        ? 'Ini rincian perawatannya.' : 'Ada yang bisa kubantu?')) + partialWarning), cards, page }
    }

    callCount += calls.length
    if (callCount > MAX_CALLS || new Set(calls.map(call => call.id)).size !== calls.length) break
    messages.push({
      role: 'assistant', content: null,
      tool_calls: calls.map(call => ({ id: call.id, type: 'function', function: { name: call.name, arguments: call.args } })),
    })
    for (const call of calls) {
      signal.throwIfAborted()
      let result: unknown
      try {
        const args: unknown = JSON.parse(call.args)
        if (isWriteName(call.name)) {
          const operation: PlanOperation = parseOperation(call.name, args, now)
          if (operations.length >= MAX_WRITES) throw new PlanError('Terlalu banyak operasi.')
          if (Object.hasOwn(targets, call.name)) {
            const table = targets[call.name as keyof typeof targets]
            const row = resolved.get(table + ':' + operation.args.id)
            if (!row) throw new PlanError('Cari ID yang sesuai dari data terbaru terlebih dahulu.')
            if (table !== 'operations' && (confirmTools.has(call.name) || call.name === 'update_transaction')) operation.expected = row
            if (table === 'operations') operation.expected = row.transaction as Record<string, unknown>
          }
          if (call.name === 'record_asset_maintenance') {
            const asset = resolved.get('assets:' + operation.args.asset_id)
            if (!asset || !ASSET_TYPES.includes(asset.type as AssetType)) {
              throw new PlanError('Cari satu aset yang sesuai terlebih dahulu.')
            }
            const options = getMaintenanceOptions(asset.type as AssetType)
            if (!options?.categories.some(category => category === operation.args.category)) {
              throw new PlanError('Pilih kategori perawatan yang tersedia untuk aset ini.')
            }
            if (operation.args.odometer !== undefined && asset.type !== 'vehicle') {
              throw new PlanError('Odometer hanya tersedia untuk kendaraan.')
            }
            if (typeof operation.args.date === 'string' && operation.args.date > getTodayKey(now)) {
              throw new PlanError('Tanggal pembayaran tidak bisa di masa depan.')
            }
            if (operation.args.transaction_id) {
              const expense = resolved.get('transactions:' + operation.args.transaction_id)
              if (!expense || expense.type !== 'expense' || (expense.movement && expense.movement !== 'ordinary')) {
                throw new PlanError('Cari satu pengeluaran biasa yang sesuai sebelum menghubungkannya.')
              }
              operation.expected = expense
            }
          }
          if (call.name === 'remember_category' && !/\b(?:ingat|preferensi|ke depannya|selalu)\b/i.test(input)) {
            throw new PlanError('Minta persetujuan untuk menyimpan preferensi.')
          }
          if (!/\bkategori\b/i.test(input)) await options.applyCategoryPreference?.(operation)
          operations.push(operation)
          result = { staged: true, committed: false, index: operations.length }
        } else if (call.name === 'navigate_to') {
          page = z.strictObject({ page: navigation }).parse(args).page
          result = { page }
        } else {
          const query = await read(call.name, args)
          const lists = z.record(z.string(), z.unknown()).safeParse(query.data)
          if (lists.success) {
            for (const table of ['transactions', 'goals', 'debts', 'assets', 'operations']) {
              const rows = lists.data[table]
              if (!Array.isArray(rows)) continue
              for (const row of rows) {
                if (!row || typeof row.id !== 'string') continue
                const targetedById = input.includes(row.id)
                const singleMatch = rows.length === 1 && !lists.data.truncated
                if (targetedById || singleMatch || table === 'operations') resolved.set(table + ':' + row.id, row)
              }
            }
          }
          readCalls.push({ name: call.name, args })
          if (query.cards) cards.push(...query.cards)
          result = query.data
        }
      } catch (error) {
        failed.add(call.id)
        result = { error: error instanceof PlanError ? error.message : 'Argumen tidak valid atau data gagal dibaca.' }
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result, (key, value) => ['user_id', 'receipt_key'].includes(key) ? undefined : value).slice(0, 24_000) })
    }
  }
  throw new PlanError('Permintaan terlalu kompleks untuk satu pesan. Tidak ada perubahan data.')
}
