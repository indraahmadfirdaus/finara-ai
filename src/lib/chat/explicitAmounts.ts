const amountPattern = /(?<![\p{L}\d/:-])(?<!\d[.,])(?:rp\.?\s*)?\d+(?:[.,]\d+)*\s*(?:ribu|juta|rb|jt|k)?(?![\p{L}\d/:-]|[.,]\d)/giu

function rupiah(token: string): number | undefined {
  const raw = token.trim().toLowerCase()
  const unit = raw.match(/(ribu|juta|rb|jt|k)$/)?.[1]
  const digits = raw.replace(/^rp\.?\s*/, '').replace(/\s*(?:ribu|juta|rb|jt|k)$/, '')
  const grouped = /^\d{1,3}(?:[.,]\d{3})+$/.test(digits)
  const explicit = Boolean(unit || /^rp/i.test(raw) || grouped || /^\d{4,}$/.test(digits))
  if (!explicit) return
  const amount = grouped || !unit ? Number(digits.replace(/[.,]/g, '')) : Number(digits.replace(',', '.'))
  const multiplier = unit === 'juta' || unit === 'jt' ? 1_000_000 : unit ? 1000 : 1
  const value = amount * multiplier
  return Number.isSafeInteger(value) && value > 0 ? value : undefined
}

export function explicitAmounts(input: string): number[] {
  const clauses = input.split(/,\s+|;|\n|\s+(?:dan|sama)\s+/i)
  const result: number[] = []
  for (const clause of clauses) {
    if (!/\p{L}/u.test(clause) || /^\s*(?:total|subtotal|diskon|pajak|kembalian|tunai|masing-masing|tahun)\b/i.test(clause)) continue
    // Unit prices, ranges and comparisons need natural-language interpretation.
    if (/@|\b(?:per|masing-masing|antara|sampai|dari|senilai)\b/i.test(clause)) continue
    const values = Array.from(clause.matchAll(amountPattern), match => rupiah(match[0]))
      .filter((value): value is number => value !== undefined)
    if (values.length === 1) result.push(values[0])
  }
  return result
}
