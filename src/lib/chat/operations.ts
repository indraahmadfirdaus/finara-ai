import { z } from 'zod'
import { getTodayKey, getMonthKey } from '../utils/date.ts'
import { ASSET_TYPES, MAINTENANCE_CATEGORY_IDS } from '../assets/categories.ts'

export const id = z.uuid().toLowerCase()
export const date = z.iso.date()
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
export const money = z.int().positive()
const name = z.string().trim().min(1).max(120)
const note = z.string().trim().max(1000)
export const transactionType = z.enum(['income', 'expense'])
const debtType = z.enum(['owe', 'lent'])
const assetType = z.enum(ASSET_TYPES)
const maintenanceCategory = z.enum(MAINTENANCE_CATEGORY_IDS)
export const period = z.enum(['today', 'week', 'month', 'year'])
export const navigation = z.enum(['/chat', '/dashboard', '/transactions', '/budgets', '/goals', '/debts', '/profile', '/assets'])

export const transactionCreate = z.strictObject({
  amount: money,
  type: transactionType,
  category: name,
  note: note.optional(),
  date: date.optional(),
  movement: z.enum(['ordinary', 'transfer', 'asset_purchase', 'debt_principal']).optional(),
})
export const transactionUpdate = transactionCreate.partial().extend({ id }).refine(
  fields => Object.keys(fields).some(key => key !== 'id'),
  'Tidak ada perubahan transaksi',
)

export const writeSchemas = {
  add_transaction: transactionCreate,
  update_transaction: transactionUpdate,
  delete_transaction: z.strictObject({ id }),
  set_budget: z.strictObject({ category: name, limit_amount: money, month: month.optional() }),
  add_goal: z.strictObject({ name, target_amount: money, deadline: date.nullable().optional() }),
  deposit_goal: z.strictObject({ id, amount: money }),
  add_debt: z.strictObject({ person: name, amount: money, type: debtType, note: note.optional() }),
  settle_debt: z.strictObject({ id }),
  add_asset: z.strictObject({ name, type: assetType, value: z.int().nonnegative(), institution: z.string().trim().max(120).optional(), note: note.optional() }),
  record_asset_maintenance: z.strictObject({
    asset_id: id, category: maintenanceCategory, provider: name.optional(),
    odometer: z.int().min(0).max(2_147_483_647).optional(),
    transaction_id: id.optional(), note: note.min(1).optional(), amount: money.optional(), date: date.optional(),
  }).refine(fields => fields.transaction_id
    ? fields.amount === undefined && fields.note === undefined && fields.date === undefined
    : fields.amount !== undefined && fields.note !== undefined),
  update_asset_value: z.strictObject({ id, value: z.int().nonnegative(), note: note.optional() }),
  delete_asset: z.strictObject({ id }),
  undo_transaction: z.strictObject({ id }),
  remember_category: z.strictObject({ description: name.toLowerCase(), category: name, type: transactionType }),
}
export type WriteName = keyof typeof writeSchemas
export const manualWriteSchemas = {
  delete_budget: z.strictObject({ id }),
  delete_goal: z.strictObject({ id }),
  update_asset: z.strictObject({
    id, value: z.int().nonnegative().optional(), name: name.optional(),
    institution: z.string().trim().max(120).optional(), note: note.optional(), log_note: note.optional(),
  }).refine(fields => Object.keys(fields).some(key => key !== 'id' && key !== 'log_note')),
}
export type OperationName = WriteName | keyof typeof manualWriteSchemas
export type Operation = { name: OperationName; args: Record<string, unknown> }

export function isWriteName(key: string): key is WriteName {
  return Object.hasOwn(writeSchemas, key)
}

export function parseOperation(key: WriteName, args: unknown, now: Date): Operation {
  const parsed = writeSchemas[key].parse(args)
  switch (key) {
    case 'add_transaction':
      return { name: key, args: { date: getTodayKey(now), ...parsed } }
    case 'record_asset_maintenance':
      return { name: key, args: 'transaction_id' in parsed && parsed.transaction_id
        ? parsed : { date: getTodayKey(now), ...parsed } }
    case 'set_budget':
      return { name: key, args: { month: getMonthKey(now), ...parsed } }
    default:
      return { name: key, args: parsed }
  }
}

export const turnEnvelope = z.strictObject({
  intents: z.array(z.enum(['record', 'correct', 'query', 'advice', 'hypothetical', 'negation', 'clarify', 'navigate'])).min(1).max(8),
  expected_writes: z.int().min(0).max(20),
  reply: z.string().max(8000),
})
