import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { date, id, money, month, period, transactionType } from './operations.ts'
import { getMonthKey, getMonthRange, getPeriodRange, getTodayKey, shiftDateKey } from '../utils/date.ts'
import { ASSET_TYPES, getMaintenanceOptions, MAINTENANCE_CATEGORIES } from '../assets/categories.ts'

const search = z.string().trim().min(1).max(120)
const rangeFields = {
  period: period.optional(),
  date_from: date.optional(),
  date_to: date.optional(),
}
const validRange = ({ period, date_from, date_to }: z.infer<z.ZodObject<typeof rangeFields>>) =>
  !(period && (date_from || date_to)) && (!date_from || !date_to || date_from <= date_to)
export const readSchemas = {
  get_transactions: z.strictObject({
    ...rangeFields, id: id.optional(), category: search.optional(), description: search.optional(), amount: money.optional(),
    type: transactionType.optional(), limit: z.int().min(1).max(50).optional(),
  }).refine(validRange),
  get_summary: z.strictObject({ ...rangeFields, type: z.enum(['income', 'expense', 'all']).optional() }).refine(validRange),
  get_budgets: z.strictObject({ month: month.optional() }),
  get_goals: z.strictObject({ id: id.optional(), name: search.optional() }),
  get_debts: z.strictObject({ type: z.enum(['owe', 'lent', 'all']).optional(), unsettled: z.boolean().optional(), id: id.optional(), person: search.optional(), amount: money.optional() }),
  get_assets: z.strictObject({ type: z.enum([...ASSET_TYPES, 'all']).optional(), id: id.optional(), name: search.optional(), maintenance_only: z.boolean().optional() }),
  get_asset_maintenance: z.strictObject({ asset_id: id }),
  get_insights: z.strictObject({ period: z.enum(['week', 'month']).optional() }),
  get_transaction_operations: z.strictObject({}),
  simulate_savings: z.strictObject({ target: money, current: z.int().nonnegative(), monthly: money }),
}

type ReadName = keyof typeof readSchemas
export type Card = { kind: 'transaction' | 'summary' | 'budget' | 'goal' | 'debt' | 'asset' | 'maintenance'; data: object }
export type ReadResult = { data: unknown; cards?: Card[] }
type Tx = { id: string; amount: number; category: string; note: string | null; type: 'income' | 'expense'; date: string; movement?: 'ordinary' | 'transfer' | 'asset_purchase' | 'debt_principal' }

function amount(value: unknown): number {
  return z.int().parse(value)
}

function sum(values: number[]) {
  return amount(values.reduce((total, value) => amount(total + value), 0))
}

function totals(rows: Tx[]) {
  const ordinary = rows.filter(t => !t.movement || t.movement === 'ordinary')
  const income = sum(ordinary.filter(t => t.type === 'income').map(t => amount(t.amount)))
  const expense = sum(ordinary.filter(t => t.type === 'expense').map(t => amount(t.amount)))
  const otherCashFlows = rows.filter(t => t.movement === 'asset_purchase' || t.movement === 'debt_principal')
  const cashFlow = sum([income, -expense, ...otherCashFlows.map(t => t.type === 'income' ? amount(t.amount) : -amount(t.amount))])
  const balance = amount(income - expense)
  return { income, expense, balance, cashFlow, savingsRate: income > 0 ? balance / income : null, rowCount: rows.length }
}

function spending(rows: Tx[]) {
  const categories = new Map<string, number>()
  for (const row of rows) {
    if (row.type === 'expense' && (!row.movement || row.movement === 'ordinary')) categories.set(row.category, amount((categories.get(row.category) ?? 0) + amount(row.amount)))
  }
  return categories
}

function bounds(fields: z.infer<z.ZodObject<typeof rangeFields>>, now: Date, fallback: boolean) {
  if (fields.period) return getPeriodRange(fields.period, now)
  if (fields.date_from || fields.date_to) return { start: fields.date_from, end: fields.date_to }
  return fallback ? getPeriodRange('month', now) : {}
}

function recurringExpenses(rows: Tx[]) {
  const groups = new Map<string, Tx[]>()
  for (const row of rows) {
    if (!row.note || (row.movement && row.movement !== 'ordinary')) continue
    const key = [row.note.trim().toLocaleLowerCase('id-ID'), row.category, row.amount].join('|')
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return [...groups.values()].flatMap(group => {
    const dates = [...new Set(group.map(row => row.date))].sort().slice(-3)
    if (dates.length !== 3) return []
    const gaps = dates.slice(1).map((day, index) => (Date.parse(day) - Date.parse(dates[index])) / 86_400_000)
    if (!gaps.every(gap => gap >= 25 && gap <= 35)) return []
    return [{ description: group[0].note, category: group[0].category, amount: group[0].amount, dates }]
  }).slice(0, 10)
}

export function goalCard(row: { target_amount: number; current_amount: number | null }) {
  const target = amount(row.target_amount)
  const current = amount(row.current_amount ?? 0)
  return { ...row, target, current, percent: target > 0 ? current / target * 100 : 0 }
}

export function budgetCard(row: { limit_amount: number }, used: number) {
  const limit = amount(row.limit_amount)
  return { ...row, limit, used, percent: limit > 0 ? used / limit * 100 : 0 }
}

export function createFinancialReads(db: SupabaseClient, userId: string, sessionId: string, now: Date) {
  const owned = (table: string) => db.from(table).select('*').eq('user_id', userId)
  const active = (table: string) => owned(table).is('deleted_at', null)

  async function all<T>(makeQuery: () => ReturnType<typeof owned>): Promise<T[]> {
    const rows: T[] = []
    const pageSize = 500
    let lastId: string | undefined
    for (let page = 0; page < 40; page++) {
      let query = makeQuery().order('id').limit(pageSize)
      if (lastId) query = query.gt('id', lastId)
      const result = await query.throwOnError()
      const data = result.data ?? []
      if (data.length === 0) return rows
      rows.push(...data as T[])
      lastId = id.parse(data.at(-1)?.id)
    }
    throw new Error('Financial result exceeds the supported size')
  }

  function transactions(range: { start?: string; end?: string }, type?: string) {
    let query = active('transactions')
    if (range.start) query = query.gte('date', range.start)
    if (range.end) query = query.lte('date', range.end)
    if (type && type !== 'all') query = query.eq('type', type)
    return query
  }

  async function read(name: string, raw: unknown): Promise<ReadResult> {
    if (!Object.hasOwn(readSchemas, name)) throw new Error('Unknown read tool')
    switch (name as ReadName) {
      case 'get_transactions': {
        const args = readSchemas.get_transactions.parse(raw)
        let query = transactions(bounds(args, now, false), args.type)
        if (args.id) query = query.eq('id', args.id)
        if (args.category) query = query.eq('category', args.category)
        if (args.amount) query = query.eq('amount', args.amount)
        if (args.description) {
          // Filter the returned records by literal substring, including SQL pattern characters.
          const rows = await all<Tx>(() => query)
          const term = args.description.toLocaleLowerCase('id-ID')
          const matches = rows.filter(row => row.note?.toLocaleLowerCase('id-ID').includes(term))
            .sort((a, b) => b.date.localeCompare(a.date))
          const transactions = matches.slice(0, args.limit ?? 10)
          return { data: { transactions, truncated: matches.length > transactions.length },
            cards: transactions.map(data => ({ kind: 'transaction', data })) }
        }
        const limit = args.limit ?? 10
        const { data } = await query.order('date', { ascending: false }).order('created_at', { ascending: false })
          .order('id').limit(limit + 1).throwOnError()
        const matches = (data ?? []).slice(0, limit)
        return { data: { transactions: matches, truncated: (data?.length ?? 0) > limit },
          cards: matches.map(data => ({ kind: 'transaction', data })) }
      }
      case 'get_summary': {
        const args = readSchemas.get_summary.parse(raw)
        const range = bounds(args, now, true)
        const rows = await all<Tx>(() => transactions(range, args.type))
        const data = { ...totals(rows), ...range, period: [range.start, range.end].filter(Boolean).join(' – ') }
        return { data, cards: [{ kind: 'summary', data: { ...data, balance: data.cashFlow } }] }
      }
      case 'get_budgets': {
        const args = readSchemas.get_budgets.parse(raw)
        const m = args.month ?? getMonthKey(now)
        const [budgets, tx] = await Promise.all([
          all<{ category: string; limit_amount: number }>(() => active('budgets').eq('month', m)),
          all<Tx>(() => transactions(getMonthRange(m), 'expense')),
        ])
        const byCategory = spending(tx)
        const data = budgets.map(row => budgetCard(row, byCategory.get(row.category) ?? 0))
        return { data: { budgets: data, month: m }, cards: data.map(data => ({ kind: 'budget', data })) }
      }
      case 'get_goals': {
        const args = readSchemas.get_goals.parse(raw)
        const rows = await all<{ target_amount: number; current_amount: number | null; name: string }>(() => {
          const query = active('goals')
          return args.id ? query.eq('id', args.id) : query
        })
        const matching = args.name ? rows.filter(row => row.name.toLowerCase() === args.name?.toLowerCase()) : rows
        const goals = matching.map(goalCard)
        return { data: { goals }, cards: goals.map(data => ({ kind: 'goal', data })) }
      }
      case 'get_debts': {
        const args = readSchemas.get_debts.parse(raw)
        const rows = await all<{ person: string }>(() => {
          let query = owned('debts')
          if (args.type && args.type !== 'all') query = query.eq('type', args.type)
          if (args.unsettled) query = query.eq('settled', false)
          if (args.id) query = query.eq('id', args.id)
          if (args.amount) query = query.eq('amount', args.amount)
          return query
        })
        const debts = args.person ? rows.filter(row => row.person.toLowerCase() === args.person?.toLowerCase()) : rows
        return { data: { debts }, cards: debts.length ? [{ kind: 'debt', data: { items: debts.slice(0, 20) } }] : [] }
      }
      case 'get_assets': {
        const args = readSchemas.get_assets.parse(raw)
        const typeFilter = args.type && args.type !== 'all' ? args.type : undefined
        const filtered = Boolean(typeFilter || args.id || args.name || args.maintenance_only)
        const [assets, debts] = await Promise.all([
          all<{ id: string; value: number; name: string; type: typeof ASSET_TYPES[number] }>(() => {
            let query = active('assets')
            if (typeFilter) query = query.eq('type', typeFilter)
            if (args.id) query = query.eq('id', args.id)
            if (args.maintenance_only) query = query.in('type', ASSET_TYPES.filter(type => getMaintenanceOptions(type)))
            return query
          }),
          filtered ? [] : all<{ amount: number }>(() => owned('debts').eq('type', 'owe').eq('settled', false)),
        ])
        const term = args.name?.toLowerCase()
        const exact = term ? assets.filter(asset => asset.name.toLowerCase() === term) : assets
        const rows = args.maintenance_only && term && !exact.length
          ? assets.filter(asset => asset.name.toLowerCase().includes(term)) : exact
        const totalAssets = sum(rows.map(row => amount(row.value)))
        const totalDebts = sum(debts.map(row => amount(row.amount)))
        const net = filtered ? {} : { totalDebts, netWorth: amount(totalAssets - totalDebts) }
        if (args.maintenance_only) {
          const maintenance_categories = Object.fromEntries(rows.map(asset => [asset.id,
            (getMaintenanceOptions(asset.type)?.categories ?? []).map(key => ({ id: key, label: MAINTENANCE_CATEGORIES[key] })),
          ]))
          return { data: { assets: rows, maintenance_categories } }
        }
        return { data: { assets: rows, totalAssets, ...net }, cards: [{ kind: 'asset', data: { items: rows.slice(0, 20), total: totalAssets } }] }
      }
      case 'get_asset_maintenance': {
        const { asset_id } = readSchemas.get_asset_maintenance.parse(raw)
        const { data: asset } = await active('assets').eq('id', asset_id).maybeSingle().throwOnError()
        if (!asset) return { data: { asset: null } }
        const { data } = await db.rpc('get_asset_maintenance', {
          p_asset_id: asset_id, p_offset: 0, p_available: false, p_query: '',
        }).throwOnError()
        const history = { ...data, asset_id, asset_name: asset.name, entries: data.entries.slice(0, 5) }
        return { data: history, cards: [{ kind: 'maintenance', data: history }] }
      }
      case 'get_transaction_operations': {
        readSchemas.get_transaction_operations.parse(raw)
        const { data } = await owned('chat_engine_turns').eq('session_id', sessionId)
          .order('created_at', { ascending: false }).limit(20).throwOnError()
        const operations = (data ?? []).flatMap(row => row.outcome.receipts)
          .filter(entry => ['add_transaction', 'update_transaction', 'delete_transaction'].includes(entry.tool))
          .map(({ operation_id, tool, row }) => ({ id: operation_id, tool, transaction: row }))
        return { data: { operations } }
      }
      case 'simulate_savings': {
        const { target, current, monthly } = readSchemas.simulate_savings.parse(raw)
        const remaining = Math.max(target - current, 0)
        return { data: { target, current, monthly, remaining, months: Math.ceil(remaining / monthly) } }
      }
      case 'get_insights': {
        const { period = 'month' } = readSchemas.get_insights.parse(raw)
        const current = getPeriodRange(period, now)
        const previousEnd = shiftDateKey(current.start, -1)
        const previousMonth = getMonthRange(previousEnd.slice(0, 7))
        const previous = period === 'week'
          ? { start: shiftDateKey(current.start, -7), end: previousEnd }
          : { start: previousMonth.start, end: [previousMonth.end, previousEnd.slice(0, 7) + getTodayKey(now).slice(7)].sort()[0] }
        const [rows, previousRows, recurrenceRows] = await Promise.all([
          all<Tx>(() => transactions(current)),
          all<Tx>(() => transactions(previous)),
          all<Tx>(() => transactions({ start: shiftDateKey(current.end, -180), end: current.end }, 'expense')),
        ])
        const priorSpending = spending(previousRows)
        const topCategories = [...spending(rows)].sort((a, b) => b[1] - a[1]).slice(0, 5)
        const categoryChanges = topCategories.map(([category, expense]) => ({
          category, expense, previous: priorSpending.get(category) ?? 0,
        }))
        const anomalies = categoryChanges.filter(entry => entry.previous > 0 &&
          entry.expense >= entry.previous * 2 && entry.expense - entry.previous >= 50_000)
        const currentTotals = totals(rows)
        return { data: { period, current: { ...current, ...currentTotals }, previous: { ...previous, ...totals(previousRows) },
          categoryChanges, anomalies, possibleRecurringExpenses: recurringExpenses(recurrenceRows) },
          cards: [{ kind: 'summary', data: { ...currentTotals, balance: currentTotals.cashFlow,
            period: current.start + ' ? ' + current.end } }] }
      }
    }
  }

  async function applyCategoryPreference(operation: { name: string; args: Record<string, unknown> }) {
    if (operation.name !== 'add_transaction' || typeof operation.args.note !== 'string') return
    const { data } = await owned('transaction_category_preferences').eq('type', operation.args.type)
      .eq('description', operation.args.note.toLowerCase()).maybeSingle().throwOnError()
    if (data) operation.args.category = data.category
  }
  return { read, applyCategoryPreference }
}
