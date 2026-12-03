<script setup lang="ts">
/**
 * 尾數表（2026-12-03 改版）：不出現左右捲動；手機第一行期數／日期／獎號、第二行 0～9 十格。
 * 點欄位標題換排法：期數、某個尾數開幾顆。
 */
import { nextSort, sortRows, type SortDir, type SortState } from '~/utils/draws-sort'
import { ROW_LIMIT, csv, monthDay, shortTerm, type TailRow } from '~/utils/draws-format'
import { pad2 } from '~/utils/overview-format'

const props = defineProps<{
  /** 已是最新一期在前 */
  rows: TailRow[]
  rawTerm: boolean
}>()

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const
type Key = 'issue' | `t${typeof DIGITS[number]}`
const DEFAULT_DIR = Object.fromEntries([
  ['issue', 'desc'],
  ...DIGITS.map(d => [`t${d}`, 'desc'])
]) as Record<Key, SortDir>
const sort = ref<SortState<Key>>({ key: 'issue', dir: 'desc' })
function setSort(k: Key) {
  sort.value = nextSort(sort.value, k, DEFAULT_DIR)
}
const tailKey = (d: number): Key => `t${d}` as Key

const indexed = computed(() => props.rows.map((row, i) => ({ row, i })))
const sorted = computed(() => {
  const { key, dir } = sort.value
  if (key === 'issue') return dir === 'desc' ? indexed.value : [...indexed.value].reverse()
  const d = Number(key.slice(1))
  return sortRows(indexed.value, x => x.row.tails[d] ?? 0, dir, x => x.i)
})
const showAll = ref(false)
const visible = computed(() => (showAll.value ? sorted.value : sorted.value.slice(0, ROW_LIMIT)))

function cellClass(count: number, isStreak: boolean): string {
  if (count <= 0) return 'text-dimmed'
  if (count === 1) {
    // 連莊尾：字要大到一眼看得出來
    return isStreak
      ? 'bg-fuchsia-300 text-black font-black text-base'
      : 'bg-fuchsia-300 text-fuchsia-900'
  }
  if (count === 2) return 'bg-fuchsia-500 text-white'
  return 'bg-red-600 text-white'
}

const GRID = 'grid grid-cols-[auto_auto_minmax(0,1fr)] sm:grid-cols-[5.5rem_3.5rem_minmax(0,16rem)_minmax(0,22rem)] gap-x-3'
</script>

<template>
  <div class="text-sm">
    <div
      class="hidden sm:grid items-center bg-elevated px-3 py-2 text-xs text-muted"
      :class="GRID"
    >
      <span><DrawsSortButton
        label="期數"
        :active="sort.key === 'issue'"
        :dir="sort.dir"
        @click="setSort('issue')"
      /></span>
      <span>日期</span>
      <span>獎號</span>
      <span class="grid grid-cols-10 justify-items-center">
        <DrawsSortButton
          v-for="d in DIGITS"
          :key="`h-${d}`"
          :label="String(d)"
          :active="sort.key === tailKey(d)"
          :dir="sort.dir"
          @click="setSort(tailKey(d))"
        />
      </span>
    </div>
    <div class="flex flex-wrap items-center gap-1 bg-elevated px-3 py-2 text-xs text-muted sm:hidden">
      <span class="mr-1">排序</span>
      <DrawsSortButton
        label="期數"
        :active="sort.key === 'issue'"
        :dir="sort.dir"
        @click="setSort('issue')"
      />
      <span class="ml-2 mr-1">尾</span>
      <DrawsSortButton
        v-for="d in DIGITS"
        :key="`m-${d}`"
        :label="String(d)"
        :active="sort.key === tailKey(d)"
        :dir="sort.dir"
        @click="setSort(tailKey(d))"
      />
    </div>

    <div
      v-for="{ row } in visible"
      :key="`t-${row.issue}`"
      class="items-center gap-y-1.5 border-t border-default px-3 py-2 even:bg-elevated/40"
      :class="GRID"
    >
      <span class="font-mono font-semibold text-highlighted">{{ shortTerm(row.issue, rawTerm) }}</span>
      <span class="font-mono text-muted">{{ monthDay(row.date) }}</span>
      <span class="flex flex-wrap gap-x-1.5 font-mono">
        <span
          v-for="n in csv(row.prizes)"
          :key="n"
        >{{ pad2(n) }}</span>
      </span>
      <span class="col-span-full grid grid-cols-10 gap-0.5 font-mono text-xs sm:col-span-1">
        <span
          v-for="d in DIGITS"
          :key="`c-${d}`"
          class="flex h-8 flex-col items-center justify-center rounded leading-none"
          :class="cellClass(row.tails[d] ?? 0, row.streakDigits.has(d))"
        >
          <span class="text-[9px] opacity-60 sm:hidden">{{ d }}</span>
          <span>{{ (row.tails[d] ?? 0) === 0 ? '' : row.tails[d] }}</span>
        </span>
      </span>
    </div>

    <div
      v-if="sorted.length > ROW_LIMIT"
      class="flex justify-center border-t border-default py-3"
    >
      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        :icon="showAll ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        @click="showAll = !showAll"
      >
        {{ showAll ? `只看前 ${ROW_LIMIT} 列` : `顯示全部 ${sorted.length} 列` }}
      </UButton>
    </div>
  </div>
</template>
