/**
 * /draws 表格排序（2026-12-03 使用者選「點欄位標題換排法」）。純函式，不改傳入的陣列。
 */

export type SortDir = 'asc' | 'desc'

export interface SortState<K extends string> {
  key: K
  dir: SortDir
}

/** 隔期格目前的值＝記錄最左邊的數字（這格已幾期沒開出）；還沒有記錄時是 null */
export function currentValue(record: string): number | null {
  if (!record) return null
  const n = Number.parseInt(record.split(',')[0] ?? '', 10)
  return Number.isFinite(n) ? n : null
}

/** 逗號分隔數字的加總（空格略過）；整串是空的回 null */
export function sumCsv(csv: string | undefined): number | null {
  if (!csv) return null
  const nums = csv.split(',').filter(x => x !== '').map(Number).filter(Number.isFinite)
  return nums.length === 0 ? null : nums.reduce((a, b) => a + b, 0)
}

/** 點欄位標題：點同一欄方向反過來，點別欄用那一欄的預設方向 */
export function nextSort<K extends string>(
  cur: SortState<K>,
  key: K,
  defaults: Readonly<Record<K, SortDir>>
): SortState<K> {
  if (cur.key === key) return { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' }
  return { key, dir: defaults[key] }
}

/**
 * 依 value 排序；一樣大照 tiebreak 由小到大；value 是 null 的不論方向都排最後。
 */
export function sortRows<T>(
  rows: readonly T[],
  value: (r: T) => number | null,
  dir: SortDir,
  tiebreak: (r: T) => number
): T[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    if (va === null && vb === null) return tiebreak(a) - tiebreak(b)
    if (va === null) return 1
    if (vb === null) return -1
    return (va - vb) * sign || tiebreak(a) - tiebreak(b)
  })
}
