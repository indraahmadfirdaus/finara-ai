import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { commitPlan } from './financialWrites'
import { id, type Operation } from './operations'

export async function executeManual(
  db: SupabaseClient, userId: string, request: NextRequest, operation: Operation,
  responseKey: 'transaction' | 'budget' | 'asset' | 'goal' | 'debt' | null, status = 200,
) {
  const key = id.safeParse(request.headers.get('Idempotency-Key') ?? crypto.randomUUID())
  if (!key.success) return NextResponse.json({ error: 'Invalid idempotency key' }, { status: 400 })
  try {
    const requestId = key.data
    const inputKey = createHash('sha256').update(JSON.stringify(operation)).digest('hex')
    const { receipts } = await commitPlan(db, { userId, session: requestId, request: requestId, inputKey },
      { mode: 'execute', operations: [operation], reply: '' }, 'manual')
    if (!responseKey) return NextResponse.json({ success: true })
    const row = { ...receipts[0].row }
    delete row.receipt_key
    return NextResponse.json({ [responseKey]: row }, { status })
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
    if (code === 'P0002') return NextResponse.json({ error: 'Record not found or no longer active' }, { status: 404 })
    if (code === '22023') return NextResponse.json({ error: 'Invalid operation or reused key' }, { status: 409 })
    return NextResponse.json({ error: 'Operation could not be verified' }, { status: 500 })
  }
}
