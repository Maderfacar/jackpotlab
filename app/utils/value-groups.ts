/**
 * /draws「值分組」（2026-12-03 使用者）：隔期格依目前的值（記錄最左邊的數字）分組，
 * 列出每組有哪幾格、各格剩下的獎號。空的格子照樣算、不另外標。
 */
import type { AnalysisPeriod } from './analysis'
import { currentValue } from './draws-sort'

export interface ValueSlot {
  period: number
  prizes: number[]
}

export interface ValueGroup {
  value: number
  slots: ValueSlot[]
  /** 這組剩下的獎號合計幾顆 */
  count: number
}

export function groupByValue(periods: readonly AnalysisPeriod[]): ValueGroup[] {
  const byValue = new Map<number, ValueSlot[]>()
  for (const p of periods) {
    const v = currentValue(p.record)
    if (v === null) continue
    byValue.set(v, [...(byValue.get(v) ?? []), { period: p.period, prizes: [...p.prizes] }])
  }
  return [...byValue.entries()]
    .sort(([a], [b]) => a - b)
    .map(([value, slots]) => {
      const sorted = [...slots].sort((a, b) => a.period - b.period)
      return { value, slots: sorted, count: sorted.reduce((a, s) => a + s.prizes.length, 0) }
    })
}
