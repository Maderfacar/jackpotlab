import type { HistoryEntry } from './analysis'

/**
 * /draws 的顯示小工具。
 */

/**
 * 期數縮短（2026-10-21）：台彩慢彩種 115000255 = 民國 115 年第 255 期，一年不到一千期，
 * 中間三個 0 拿掉 → 115255；民國 96～99 年只有兩位數年份：96000001 → 96001。
 * 賓果（一年上萬期）、加州（YYYYMMDD）傳 raw=true 照原樣。
 */
export function shortTerm(term: number | string, raw: boolean): string {
  const s = String(term)
  if (raw) return s
  const m = /^(\d{2,3})000(\d{3})$/.exec(s)
  return m ? `${m[1]}${m[2]}` : s
}

/** YYYY-MM-DD → MM-DD */
export function monthDay(date: string): string {
  return date.length >= 10 ? date.slice(5, 10) : date
}

/** 逗號分隔字串 → 陣列（空字串 → 空陣列） */
export function csv(s: string | undefined): string[] {
  return s ? s.split(',') : []
}

/** 列表一開始顯示幾列，其餘按「顯示全部」展開（2026-12-03 使用者選 B） */
export const ROW_LIMIT = 20

/** 尾數表的一列：多記這期哪些尾數是「連莊尾」 */
export type TailRow = HistoryEntry & { streakDigits: Set<number> }
