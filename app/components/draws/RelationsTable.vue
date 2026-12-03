<script setup lang="ts">
/**
 * 獎號關聯表（2026-12-03 改版）：不出現左右捲動；手機第一行期數＋總和、第二行隔期／數值／位置。
 * 點欄位標題換排法：期數、總和。
 */
import type { HistoryEntry } from '~/utils/analysis'
import { nextSort, sortRows, type SortDir, type SortState } from '~/utils/draws-sort'
import { ROW_LIMIT, csv, shortTerm } from '~/utils/draws-format'

const props = defineProps<{
  /** 已是最新一期在前 */
  rows: HistoryEntry[]
  rawTerm: boolean
}>()

type Key = 'issue' | 'sum'
const DEFAULT_DIR: Record<Key, SortDir> = { issue: 'desc', sum: 'asc' }
const sort = ref<SortState<Key>>({ key: 'issue', dir: 'desc' })
function setSort(k: Key) {
  sort.value = nextSort(sort.value, k, DEFAULT_DIR)
}

/** 原本的順序（最新在前）當第二順序：一樣大時新的在前 */
const indexed = computed(() => props.rows.map((row, i) => ({ row, i })))
const sorted = computed(() => {
  if (sort.value.key === 'issue') {
    return sort.value.dir === 'desc' ? indexed.value : [...indexed.value].reverse()
  }
  return sortRows(indexed.value, x => (typeof x.row.sum === 'number' ? x.row.sum : null), sort.value.dir, x => x.i)
})
const showAll = ref(false)
const visible = computed(() => (showAll.value ? sorted.value : sorted.value.slice(0, ROW_LIMIT)))

/** 隔期、值：整欄取最長的字數當每格寬度，上下列才對得齊 */
const widest = (pick: (r: HistoryEntry) => string | undefined): number =>
  props.rows.reduce((w, r) => Math.max(w, ...csv(pick(r)).map(x => x.length)), 1)
const periodsWidth = computed(() => widest(r => r.periods))
const valuesWidth = computed(() => widest(r => r.values))

/** 位置只顯示 y（"5-2,3-1" → ["2","1"]；2026-10-22） */
const yOnly = (positions: string | undefined): string[] => csv(positions).map(p => p.split('-')[1] ?? '')

const GRID = 'grid grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[5.5rem_minmax(0,1fr)_3rem_minmax(0,1fr)_minmax(0,0.8fr)] gap-x-3'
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
      <span>隔期</span>
      <span class="text-right"><DrawsSortButton
        label="總和"
        :active="sort.key === 'sum'"
        :dir="sort.dir"
        @click="setSort('sum')"
      /></span>
      <span>數值</span>
      <span>位置</span>
    </div>
    <div class="flex flex-wrap items-center gap-1 bg-elevated px-3 py-2 text-xs text-muted sm:hidden">
      <span class="mr-1">排序</span>
      <DrawsSortButton
        label="期數"
        :active="sort.key === 'issue'"
        :dir="sort.dir"
        @click="setSort('issue')"
      />
      <DrawsSortButton
        label="總和"
        :active="sort.key === 'sum'"
        :dir="sort.dir"
        @click="setSort('sum')"
      />
    </div>

    <div
      v-for="{ row } in visible"
      :key="`r-${row.issue}`"
      class="items-baseline gap-y-1 border-t border-default px-3 py-2 even:bg-elevated/40"
      :class="GRID"
    >
      <span class="order-1 font-mono font-semibold text-highlighted">{{ shortTerm(row.issue, rawTerm) }}</span>
      <span class="order-2 text-right font-mono sm:order-3">
        <span class="mr-1 text-xs text-dimmed sm:hidden">總和</span>{{ row.sum === '' || row.sum === undefined ? '' : row.sum }}
      </span>
      <div class="order-3 col-span-full flex flex-wrap gap-x-4 gap-y-1 font-mono sm:contents">
        <span class="sm:order-2">
          <span class="mr-1 text-xs text-dimmed sm:hidden">隔</span><DrawsCells
            :items="csv(row.periods)"
            :width="periodsWidth"
          />
        </span>
        <span class="sm:order-4">
          <span class="mr-1 text-xs text-dimmed sm:hidden">值</span><DrawsCells
            :items="csv(row.values)"
            :width="valuesWidth"
          />
        </span>
        <span class="sm:order-5">
          <span class="mr-1 text-xs text-dimmed sm:hidden">y</span><DrawsCells
            :items="yOnly(row.positions)"
            :width="1"
          />
        </span>
      </div>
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
