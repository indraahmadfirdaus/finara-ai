import { money } from './operations.ts'

const rupiah = '(?:rp\\.?\\s*)?([0-9][0-9.,]*)(?:\\s*)$'
const lineAmount = new RegExp(rupiah, 'i')

function readAmount(line: string): number | undefined {
  const raw = line.match(lineAmount)?.[1]
  if (!raw) return
  // An IDR receipt may print .00 or ,00 after an otherwise grouped amount.
  const whole = raw.replace(/[.,]00$/, '')
  if (!/^\d+$|^\d{1,3}([.,])\d{3}(?:\1\d{3})*$/.test(whole)) return
  const parsed = money.safeParse(Number(whole.replace(/[.,]/g, '')))
  return parsed.success ? parsed.data : undefined
}

export function reconcileReceipt(text: string) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const amounts = (label: RegExp) => lines.filter(line => label.test(line)).map(readAmount)
  const totals = amounts(/^(?:grand\s+total|total(?:\s+(?:akhir|bayar|tagihan|pembayaran))?|jumlah\s+tagihan)\s*(?:[:=]|(?=\s+(?:rp\.?\s*)?\d))/i)
  const subtotals = amounts(/^(?:sub\s*total|total\s+sebelum\s+pajak)\b/i)
  const taxes = amounts(/^(?:pajak|ppn|tax)\b/i)
  const discounts = amounts(/^(?:diskon|discount|potongan)\b/i)
  const adjustments = [...taxes, ...discounts]
  if (totals.length !== 1 || totals[0] === undefined) return { ok: false } as const
  if (subtotals.length > 1 || (adjustments.length && subtotals.length !== 1) ||
      [...subtotals, ...adjustments].some(value => value === undefined)) return { ok: false } as const
  const total = totals[0]
  const sum = (values: (number | undefined)[]) => values.reduce<number>((value, item) => value + (item ?? 0), 0)
  if (subtotals.length && sum(subtotals) + sum(taxes) - sum(discounts) !== total) return { ok: false } as const
  return { ok: true, total } as const
}
