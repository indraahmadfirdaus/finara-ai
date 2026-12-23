import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getPeriodRange } from '@/lib/utils/date'
import { executeManual } from '@/lib/chat/manualWrite'
import { date, id, period, transactionCreate, transactionType, transactionUpdate } from '@/lib/chat/operations'

const filters = z.object({
  period: period.optional(),
  category: z.string().max(120).optional(),
  type: transactionType.optional(),
  date_from: date.optional(),
  date_to: date.optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(200),
}).refine(({ date_from, date_to }) => !date_from || !date_to || date_from <= date_to)

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = filters.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid transaction filters' }, { status: 400 })
  const { period, category, type, date_from, date_to, limit } = parsed.data

  let query = supabase.from('transactions').select('*').eq('user_id', user.id).is('deleted_at', null)
    .order('date', { ascending: false }).order('created_at', { ascending: false }).limit(limit)
  const range = period && !date_from && !date_to ? getPeriodRange(period) : { start: date_from, end: date_to }
  if (range.start) query = query.gte('date', range.start)
  if (range.end) query = query.lte('date', range.end)
  if (category) query = query.ilike('category', '%' + category + '%')
  if (type) query = query.eq('type', type)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: 'Transactions could not be read' }, { status: 500 })
  return NextResponse.json({ transactions: data })
}

export async function POST(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = transactionCreate.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'add_transaction', args: parsed.data }, 'transaction', 201)
}

export async function PATCH(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = transactionUpdate.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'update_transaction', args: parsed.data }, 'transaction')
}

export async function DELETE(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = id.safeParse(request.nextUrl.searchParams.get('id'))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'delete_transaction', args: { id: parsed.data } }, null)
}
