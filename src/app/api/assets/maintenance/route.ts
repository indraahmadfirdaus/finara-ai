import { createHash } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ASSET_TYPES, getMaintenanceOptions } from '@/lib/assets/categories'
import { date, id, money } from '@/lib/chat/operations'
import { createClient } from '@/lib/supabase/server'
import { getTodayKey } from '@/lib/utils/date'

const assetTypes = z.enum(ASSET_TYPES)
const filters = z.object({
  asset_id: id,
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
  available: z.enum(['true', 'false']).default('false'),
  query: z.string().trim().max(120).default(''),
})
const recordFields = {
  asset_id: id,
  category: z.string().min(1).max(40),
  provider: z.string().trim().max(120).optional(),
  odometer: z.int().min(0).max(2_147_483_647).optional(),
}
const recordRequest = z.union([
  z.strictObject({ ...recordFields, transaction_id: id }),
  z.strictObject({ ...recordFields, note: z.string().trim().min(1).max(1000), amount: money, date }),
])
const purchaseRequest = z.strictObject({
  asset_id: id,
  purchased_on: date.nullable(),
  purchase_price: z.int().nonnegative().nullable(),
})

function databaseError(code: string | undefined) {
  if (code === 'P0002') return NextResponse.json({ error: 'Aset atau transaksi sudah tidak tersedia.' }, { status: 404 })
  if (code === '23505' || code === 'P0409') return NextResponse.json({ error: 'Transaksi sudah terhubung ke perawatan aset.' }, { status: 409 })
  if (code === '22023') return NextResponse.json({ error: 'Permintaan perawatan tidak valid atau sudah dipakai.' }, { status: 409 })
  if (code && ['PGRST202', '42P01', '42703', '42883'].includes(code)) {
    return NextResponse.json({ error: 'Fitur perawatan belum aktif di database Finara.' }, { status: 503 })
  }
  console.error('Finara asset maintenance request failed', code)
  return NextResponse.json({ error: 'Data perawatan belum bisa diproses.' }, { status: 500 })
}

export async function GET(request: NextRequest) {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = filters.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) return NextResponse.json({ error: 'Filter perawatan tidak valid.' }, { status: 400 })
  const { asset_id, offset, available, query } = parsed.data
  const { data, error } = await db.rpc('get_asset_maintenance', {
    p_asset_id: asset_id, p_offset: offset, p_available: available === 'true', p_query: query,
  })
  if (error) return databaseError(error.code)
  return NextResponse.json({ ...data, entries: data.entries.slice(0, 30), has_more: data.entries.length > 30 })
}

export async function POST(request: NextRequest) {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = recordRequest.safeParse(await request.json().catch(() => null))
  const requestId = id.safeParse(request.headers.get('Idempotency-Key') ?? crypto.randomUUID())
  if (!parsed.success || !requestId.success) {
    return NextResponse.json({ error: 'Periksa kategori, deskripsi, nominal, dan tanggal.' }, { status: 400 })
  }

  const fields = parsed.data
  if ('date' in fields && fields.date > getTodayKey()) {
    return NextResponse.json({ error: 'Tanggal pembayaran tidak bisa di masa depan.' }, { status: 400 })
  }
  const { data: asset, error: assetError } = await db.from('assets').select('type')
    .eq('id', fields.asset_id).eq('user_id', user.id).is('deleted_at', null).maybeSingle()
  if (assetError) return databaseError(assetError.code)
  if (!asset) return databaseError('P0002')
  const type = assetTypes.parse(asset.type)
  const options = getMaintenanceOptions(type)
  if (!options?.categories.some(category => category === fields.category)) {
    return NextResponse.json({ error: 'Kategori perawatan tidak tersedia untuk aset ini.' }, { status: 400 })
  }
  if (type !== 'vehicle' && fields.odometer !== undefined) {
    return NextResponse.json({ error: 'Odometer tersedia untuk aset kendaraan.' }, { status: 400 })
  }

  const { data, error } = await db.rpc('record_asset_maintenance', {
    p_asset_id: fields.asset_id,
    p_category: fields.category,
    p_request_id: requestId.data,
    p_request_key: createHash('sha256').update(JSON.stringify(fields)).digest('hex'),
    p_transaction_id: 'transaction_id' in fields ? fields.transaction_id : null,
    p_provider: fields.provider || null,
    p_odometer: fields.odometer ?? null,
    p_expense: 'amount' in fields ? {
      amount: fields.amount, note: fields.note, date: fields.date, category: options.expenseCategory,
    } : null,
  })
  if (error) return databaseError(error.code)
  return NextResponse.json({ id: data }, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = purchaseRequest.safeParse(await request.json().catch(() => null))
  if (!parsed.success || (parsed.data.purchased_on && parsed.data.purchased_on > getTodayKey())) {
    return NextResponse.json({ error: 'Periksa tanggal dan harga beli.' }, { status: 400 })
  }
  const { asset_id, ...purchase } = parsed.data
  const { data, error } = await db.from('assets').update(purchase)
    .eq('id', asset_id).eq('user_id', user.id).is('deleted_at', null)
    .in('type', ['property', 'vehicle', 'other']).select('id').maybeSingle()
  if (error) return databaseError(error.code)
  if (!data) return databaseError('P0002')
  return NextResponse.json({ success: true })
}

export async function DELETE(request: NextRequest) {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = id.safeParse(request.nextUrl.searchParams.get('id'))
  if (!parsed.success) return NextResponse.json({ error: 'ID perawatan tidak valid.' }, { status: 400 })
  const { error } = await db.from('asset_maintenance').update({ unlinked_at: new Date().toISOString() })
    .eq('id', parsed.data).eq('user_id', user.id).is('unlinked_at', null)
  if (error) return databaseError(error.code)
  return NextResponse.json({ success: true })
}
