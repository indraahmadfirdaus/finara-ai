import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { executeManual } from '@/lib/chat/manualWrite'
import { writeSchemas } from '@/lib/chat/operations'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const type = searchParams.get('type') as 'owe' | 'lent' | null
  const settled = searchParams.get('settled')

  let query = supabase
    .from('debts')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (type) query = query.eq('type', type)
  if (settled !== null) query = query.eq('settled', settled === 'true')

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ debts: data })
}

export async function POST(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = writeSchemas.add_debt.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'add_debt', args: parsed.data }, 'debt', 201)
}

export async function PATCH(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = writeSchemas.settle_debt.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'settle_debt', args: parsed.data }, 'debt')
}
