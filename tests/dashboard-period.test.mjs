import assert from 'node:assert/strict'
import test from 'node:test'
import { getDashboardPeriod, summarizeDashboard } from '../src/lib/dashboard/summary.ts'

const atNewYearWIB = new Date('2024-12-31T17:05:00Z')

test('dashboard periods use WIB and include calendar boundaries', () => {
  assert.deepEqual(getDashboardPeriod('week', atNewYearWIB).range, {
    start: '2024-12-26',
    end: '2025-01-01',
  })
  assert.deepEqual(getDashboardPeriod('last-month', atNewYearWIB).range, {
    start: '2024-12-01',
    end: '2024-12-31',
  })
  assert.deepEqual(getDashboardPeriod('last-month', new Date('2024-02-29T17:05:00Z')).range, {
    start: '2024-02-01',
    end: '2024-02-29',
  })
  assert.equal(getDashboardPeriod(['week', 'year'], atNewYearWIB).id, 'month')
})

const transaction = (date, amount, type = 'expense', movement = 'ordinary') => ({
  date, amount, type, movement, category: 'Makan',
})

test('selected period reconciles cash flow, category totals, and spending buckets', () => {
  const { id, range } = getDashboardPeriod('last-month', atNewYearWIB)
  const result = summarizeDashboard([
    transaction('2024-11-30', 500),
    transaction('2024-12-01', 25),
    transaction('2024-12-06', 200, 'income'),
    transaction('2024-12-07', 60, 'expense', 'transfer'),
    transaction('2024-12-14', 50, 'expense', 'asset_purchase'),
    transaction('2024-12-17', 10, 'income', 'debt_principal'),
    transaction('2024-12-31', 70),
    transaction('2025-01-01', 800),
  ], id, range)

  assert.deepEqual([result.income, result.expense, result.balance], [200, 95, 65])
  assert.deepEqual(result.categories, [['Makan', 95]])
  assert.deepEqual(result.spending.map(({ label, value }) => [label, value]), [
    ['1–7', 25], ['8–14', 0], ['15–21', 0], ['22–28', 0], ['29–31', 70],
  ])
  assert.equal(result.spending[4].percent, 100)
})

test('week crosses months and year groups transactions into quarters to date', () => {
  const week = getDashboardPeriod('week', atNewYearWIB)
  const weekly = summarizeDashboard([
    transaction('2024-12-26', 40),
    transaction('2025-01-01', 60),
  ], week.id, week.range)
  assert.deepEqual(weekly.spending.map(item => item.value), [40, 0, 0, 0, 0, 0, 60])

  const year = getDashboardPeriod('year', new Date('2025-07-01T02:00:00Z'))
  const yearly = summarizeDashboard([
    transaction('2025-03-31', 10),
    transaction('2025-04-01', 30),
    transaction('2025-07-01', 50),
    transaction('2025-07-02', 900),
  ], year.id, year.range)
  assert.deepEqual(yearly.spending.map(item => item.value), [10, 30, 50])
  assert.equal(yearly.expense, 90)
})
