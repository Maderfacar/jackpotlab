/**
 * /draws「值分組」（2026-12-03 使用者）：隔期格依目前的值（記錄最左邊的數字）分組，
 * 列出每組有哪幾格、各格剩下的獎號。空的格子照樣算、不另外標。
 */
import { hydrateFromDraws, processDraw, type AnalysisDrawInput, type AnalysisPeriod } from './analysis'
import { currentValue } from './draws-sort'

export interface ValueSlot {
  period: number
  prizes: number[]
}

export interface ValueGroupRow {
  value: number
  slots: ValueSlot[]
  /** 這組剩下的獎號合計幾顆 */
  count: number
}

export function groupByValue(periods: readonly AnalysisPeriod[]): ValueGroupRow[] {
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

export interface DrawnNumber {
  n: number
  /** 這顆開出時，它所在那格的值（＝獎號關聯的「數值」）；找不到所在格時是 null */
  value: number | null
}

export interface PastBoard {
  issue: string
  date: string
  /** 這期開出的號碼（由小到大）與各自的值 */
  drawn: DrawnNumber[]
  /** 這期開獎「前」的值盤面 */
  groups: ValueGroupRow[]
}

/**
 * 最近 k 期，每期開獎前的值盤面＋這期開出的號碼各自來自哪個值（2026-12-04 使用者）。
 * 用同一套引擎從頭重算：先算到倒數第 k 期之前，再一期一期往前推。最新一期在前。
 */
export function pastBoards(
  gameId: string,
  n: number,
  drawsAsc: readonly AnalysisDrawInput[],
  k: number
): PastBoard[] {
  const start = Math.max(0, drawsAsc.length - k)
  let state = hydrateFromDraws(gameId, n, drawsAsc.slice(0, start))
  const out: PastBoard[] = []
  for (const draw of drawsAsc.slice(start)) {
    const groups = groupByValue(state.periods)
    state = processDraw(state, draw)
    const h = state.history.at(-1)!
    const values = (h.values ?? '').split(',')
    const drawn = h.prizes.split(',').filter(x => x !== '').map((x, i) => {
      const v = values[i]
      return { n: Number(x), value: v === undefined || v === '' ? null : Number(v) }
    })
    out.push({ issue: h.issue, date: h.date, drawn, groups })
  }
  return out.reverse()
}
