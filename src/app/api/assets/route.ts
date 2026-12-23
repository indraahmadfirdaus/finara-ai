import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { executeManual } from '@/lib/chat/manualWrite'
import { id, writeSchemas, manualWriteSchemas } from '@/lib/chat/operations'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('type', { ascending: true })
    .order('name', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const total = (data ?? []).reduce((s, a) => s + a.value, 0)
  return NextResponse.json({ assets: data ?? [], total })
}

export async function POST(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = writeSchemas.add_asset.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'add_asset', args: parsed.data }, 'asset', 201)
}

export async function PATCH(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = manualWriteSchemas.update_asset.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: z.flattenError(parsed.error) }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'update_asset', args: parsed.data }, 'asset')
}

export async function DELETE(request: NextRequest) {
  const db = await createClient()
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = id.safeParse(request.nextUrl.searchParams.get('id'))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  return executeManual(db, user.id, request, { name: 'delete_asset', args: { id: parsed.data } }, null)
}
