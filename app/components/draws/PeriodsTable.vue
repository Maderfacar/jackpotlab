<script setup lang="ts">
/**
 * 隔期狀態表（2026-12-03 改版）：不出現左右捲動；手機每列兩行（記錄在第二行）。
 * 點欄位標題換排法：隔期、剩餘顆數、目前的值（記錄最左邊的數字）。
 */
import type { AnalysisPeriod } from '~/utils/analysis'
import { currentValue, nextSort, sortRows, type SortDir, type SortState } from '~/utils/draws-sort'
import { ROW_LIMIT, monthDay, shortTerm } from '~/utils/draws-format'
import { pad2 } from '~/utils/overview-format'

const props = defineProps<{
  rows: AnalysisPeriod[]
  /** 各格目前值的平均：記錄最左邊的數字 ≥ 平均就紅字 */
  average: number
  /** 開出的號碼裡有自己的日期（幾號）就紅字；賓果不用 */
  showDateRed: boolean
  /** 期數照原樣（賓果、加州） */
  rawTerm: boolean
}>()

type Key = 'period' | 'count' | 'value'
const DEFAULT_DIR: Record<Key, SortDir> = { period: 'asc', count: 'desc', value: 'asc' }
const sort = ref<SortState<Key>>({ key: 'period', dir: 'asc' })
function setSort(k: Key) {
  sort.value = nextSort(sort.value, k, DEFAULT_DIR)
}

const VALUE_OF: Record<Key, (r: AnalysisPeriod) => number | null> = {
  period: r => r.period,
  count: r => r.prizes.length,
  value: r => currentValue(r.record)
}

const sorted = computed(() => sortRows(props.rows, VALUE_OF[sort.value.key], sort.value.dir, r => r.period))
const showAll = ref(false)
const visible = computed(() => (showAll.value ? sorted.value : sorted.value.slice(0, ROW_LIMIT)))

/** 記錄：最新的值＋後面 4 個直接顯示，其餘點 ▼ 展開（展開後直接換行，不用捲動框） */
const RECORD_VISIBLE = 5
const expanded = ref<Set<number>>(new Set())
function toggle(period: number) {
  const next = new Set(expanded.value)
  if (next.has(period)) next.delete(period)
  else next.add(period)
  expanded.value = next
}

const parts = (r: AnalysisPeriod): string[] => (r.record ? r.record.split(',').filter(x => x !== '') : [])
const shownParts = (r: AnalysisPeriod): string[] => (expanded.value.has(r.period) ? parts(r) : parts(r).slice(0, RECORD_VISIBLE))
const isHigh = (r: AnalysisPeriod): boolean => (currentValue(r.record) ?? -1) >= props.average

const GRID = 'grid grid-cols-[2.5rem_auto_auto_minmax(0,1fr)] sm:grid-cols-[3.5rem_5.5rem_3.5rem_minmax(0,16rem)_minmax(0,1fr)] gap-x-3'
</script>

<template>
  <div class="text-sm">
    <div
      class="hidden sm:grid items-center bg-elevated px-3 py-2 text-xs text-muted"
      :class="GRID"
    >
      <span><DrawsSortButton
        label="隔期"
        :active="sort.key === 'period'"
        :dir="sort.dir"
        @click="setSort('period')"
      /></span>
      <span>期數</span>
      <span>日期</span>
      <span><DrawsSortButton
        label="獎號（顆數）"
        :active="sort.key === 'count'"
        :dir="sort.dir"
        @click="setSort('count')"
      /></span>
      <span><DrawsSortButton
        label="記錄（目前的值）"
        :active="sort.key === 'value'"
        :dir="sort.dir"
        @click="setSort('value')"
      /></span>
    </div>
    <div class="flex flex-wrap items-center gap-1 bg-elevated px-3 py-2 text-xs text-muted sm:hidden">
      <span class="mr-1">排序</span>
      <DrawsSortButton
        label="隔期"
        :active="sort.key === 'period'"
        :dir="sort.dir"
        @click="setSort('period')"
      />
      <DrawsSortButton
        label="獎號顆數"
        :active="sort.key === 'count'"
        :dir="sort.dir"
        @click="setSort('count')"
      />
      <DrawsSortButton
        label="目前的值"
        :active="sort.key === 'value'"
        :dir="sort.dir"
        @click="setSort('value')"
      />
    </div>

    <div
      v-for="row in visible"
      :key="`p-${row.period}`"
      class="items-baseline gap-y-1 border-t border-default px-3 py-2 even:bg-elevated/40"
      :class="GRID"
    >
      <span class="font-mono font-semibold text-highlighted">{{ row.period }}</span>
      <span class="font-mono text-muted">{{ row.issue ? shortTerm(row.issue, rawTerm) : '—' }}</span>
      <span
        class="font-mono"
        :class="showDateRed && row.hasEverMatched ? 'font-semibold text-rose-600' : 'text-muted'"
      >{{ row.date ? monthDay(row.date) : '—' }}</span>
      <span class="flex flex-wrap gap-x-1.5 font-mono">
        <template v-if="row.prizes.length > 0">
          <span
            v-for="n in row.prizes"
            :key="n"
          >{{ pad2(n) }}</span>
        </template>
        <span
          v-else
          class="text-dimmed"
        >—</span>
      </span>
      <div class="col-span-full flex flex-wrap items-baseline gap-x-1.5 font-mono sm:col-span-1">
        <span class="mr-1 text-xs text-dimmed sm:hidden">記錄</span>
        <template
          v-for="(part, idx) in shownParts(row)"
          :key="idx"
        >
          <span
            v-if="idx === 0"
            class="text-base font-black"
            :class="isHigh(row) ? 'text-rose-600' : 'text-highlighted'"
          >{{ part }}</span>
          <span
            v-else
            class="text-muted"
          >{{ part }}</span>
        </template>
        <button
          v-if="parts(row).length > RECORD_VISIBLE"
          type="button"
          class="rounded bg-accented px-1.5 text-xs text-muted hover:text-highlighted"
          :aria-label="expanded.has(row.period) ? '收合記錄' : '展開其餘記錄'"
          @click="toggle(row.period)"
        >
          {{ expanded.has(row.period) ? '▲' : `▼ ${parts(row).length - RECORD_VISIBLE}` }}
        </button>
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
