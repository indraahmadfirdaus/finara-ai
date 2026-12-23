import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { executeManual } from '@/lib/chat/manualWrite'
import { id, writeSchemas } from '@/lib/chat/operations'
import { createClient } from '@/lib/supabase/server'
import { getMonthKey } from '@/lib/utils/date'
import { createFinancialReads, readSchemas } from '@/lib/chat/financialReads'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const month = request.nextUrl.searchParams.get('month') ?? getMonthKey()
  if (!readSchemas.get_budgets.safeParse({ month }).success) {
    return NextResponse.json({ error: 'Invalid month' }, { status: 400 })
  }
  try {
    const reads = createFinancialReads(supabase, user.id, crypto.randomUUID(), new Date())
    const { data } = await reads.read('get_budgets', { month })
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({ error: 'Budget data could not be read' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = writeSchemas.set_budget.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'set_budget', args: { month: getMonthKey(), ...parsed.data } }, 'budget', 201)
}

export async function DELETE(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = id.safeParse(request.nextUrl.searchParams.get('id'))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'delete_budget', args: { id: parsed.data } }, null)
}
