import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { executeManual } from '@/lib/chat/manualWrite'
import { id, writeSchemas } from '@/lib/chat/operations'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  void request
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ goals: data })
}

export async function POST(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = writeSchemas.add_goal.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'add_goal', args: parsed.data }, 'goal', 201)
}

export async function PATCH(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = writeSchemas.deposit_goal.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'deposit_goal', args: parsed.data }, 'goal')
}

export async function DELETE(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = id.safeParse(request.nextUrl.searchParams.get('id'))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'delete_goal', args: { id: parsed.data } }, null)
}
