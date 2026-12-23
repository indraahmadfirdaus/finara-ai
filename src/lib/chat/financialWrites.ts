import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { budgetCard, goalCard, type Card } from './financialReads.ts'
import { id, navigation, isWriteName, manualWriteSchemas, type OperationName } from './operations.ts'
import type { Plan, PlanOperation } from './plan.ts'

const receiptSchema = z.object({
  operation_id: id,
  tool: z.custom<OperationName>(value => typeof value === 'string' && (isWriteName(value) || Object.hasOwn(manualWriteSchemas, value))),
  action: z.enum(['created', 'updated', 'deleted']),
  row: z.object({ id }).catchall(z.unknown()),
  expected_args: z.record(z.string(), z.unknown()),
  before: z.record(z.string(), z.unknown()).nullable(),
})
const outcomeSchema = z.object({
  reply: z.string(),
  planned_count: z.int().min(0).max(20),
  pending: z.boolean(),
  replayed: z.boolean().optional(),
  reads: z.array(z.object({ name: z.string(), args: z.unknown() })).max(24),
  receipts: z.array(receiptSchema).max(20),
}).refine(data => data.receipts.length === (data.pending ? 0 : data.planned_count) &&
  new Set(data.receipts.map(row => row.operation_id)).size === data.receipts.length)
type Outcome = z.infer<typeof outcomeSchema>
type Receipt = Outcome['receipts'][number]

const cardKinds: Record<OperationName, Card['kind'] | null> = {
  add_transaction: 'transaction', update_transaction: 'transaction', delete_transaction: 'transaction',
  set_budget: 'budget', add_goal: 'goal', deposit_goal: 'goal', add_debt: 'debt', settle_debt: 'debt',
  add_asset: 'asset', update_asset_value: 'asset', delete_asset: 'asset', undo_transaction: 'transaction', remember_category: null,
  record_asset_maintenance: 'maintenance',
  delete_budget: null, delete_goal: null, update_asset: null,
}

function reconcile(operations: PlanOperation[] | null, outcome: Outcome) {
  if (operations && operations.length !== outcome.receipts.length) throw new Error('Financial receipt count mismatch')
  for (const [index, receipt] of outcome.receipts.entries()) {
    const { action, tool, row, expected_args, before } = receipt
    if (operations && tool !== operations[index].name) throw new Error('Financial receipt tool mismatch')
    if (action === 'deleted' && typeof row.deleted_at !== 'string') throw new Error('Soft delete could not be verified')
    if (tool === 'settle_debt' && row.settled !== true) throw new Error('Debt settlement could not be verified')
    if (tool === 'undo_transaction') {
      if (!before || row.id !== before.id) throw new Error('Undo result ID mismatch')
      continue
    }
    if (tool === 'deposit_goal') {
      const previous = z.int().parse(before?.current_amount ?? 0)
      const increment = z.int().parse(expected_args.amount)
      if (row.id !== expected_args.id || row.current_amount !== previous + increment) throw new Error('Deposit result mismatch')
      continue
    }
    const args = operations ? operations[index].args : expected_args
    for (const [key, value] of Object.entries(args)) {
      if ((key === 'note' && tool === 'update_asset_value') || key === 'log_note') continue
      if (row[key] !== value) throw new Error('Financial receipt field mismatch: ' + key)
    }
  }
}

export async function readOutcome(db: SupabaseClient, key: TurnKey) {
  const { data, error } = await db.from('chat_engine_turns').select('input_key, outcome, navigation')
    .eq('user_id', key.userId).eq('session_id', key.session).eq('request_id', key.request).maybeSingle()
  if (error) throw error
  if (!data) return null
  if (data.input_key !== key.inputKey) throw new Error('Request ID already used')
  const outcome = outcomeSchema.parse(data.outcome)
  reconcile(null, outcome)
  return { outcome, page: navigation.safeParse(data.navigation).data }
}

export type TurnKey = { userId: string; session: string; request: string; inputKey: string }

export async function commitPlan(db: SupabaseClient, key: TurnKey, plan: Pick<Plan, 'mode' | 'operations' | 'reply' | 'page'> & { readCalls?: Plan['readCalls'] }, source = 'chat') {
  const { data, error } = await db.rpc('commit_finara_turn', {
    p_session: key.session, p_request: key.request, p_input_key: key.inputKey,
    p_operations: plan.operations, p_mode: plan.mode, p_reply: plan.reply, p_source: source, p_navigation: plan.page ?? null,
    p_reads: plan.readCalls ?? [],
  })
  if (error) throw error
  const outcome = outcomeSchema.parse(data)
  reconcile(plan.mode === 'execute' && !outcome.replayed ? plan.operations : null, outcome)
  return outcome
}

export function receiptCard(receipt: Receipt): Card | null {
  const kind = cardKinds[receipt.tool]
  if (!kind) return null
  const row = receipt.row
  const data = kind === 'budget'
    ? budgetCard(z.object({ limit_amount: z.int() }).passthrough().parse(row), z.int().parse(row.used))
    : kind === 'goal'
      ? goalCard(z.object({ target_amount: z.int(), current_amount: z.int().nullable() }).passthrough().parse(row))
      : row
  return { kind, data: { ...data, _action: receipt.action } }
}

export function encodeCard({ kind, data }: Card) {
  const fence = String.fromCharCode(96).repeat(3)
  const json = JSON.stringify(data, (key, value) => ['user_id', 'receipt_key'].includes(key) ? undefined : value)
  return '\n\n' + fence + 'card:' + kind + '\n' + json.replaceAll(String.fromCharCode(96), '\\u0060') + '\n' + fence
}
