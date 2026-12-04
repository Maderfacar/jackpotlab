<script setup lang="ts">
/**
 * 值分組（2026-12-03 使用者）：目前的值 0、1、2…各有哪幾格、各格剩下的獎號。
 * 跟其他表一樣：不左右捲動（手機第二行放各格）、點欄位標題換排法、前 20 列＋顯示全部。
 * highlight：過去某期開出的號碼標黃底、該列左邊黃線（2026-12-04）。
 */
import { nextSort, sortRows, type SortDir, type SortState } from '~/utils/draws-sort'
import { ROW_LIMIT } from '~/utils/draws-format'
import { pad2 } from '~/utils/overview-format'
import type { ValueGroupRow } from '~/utils/value-groups'

const props = defineProps<{
  groups: ValueGroupRow[]
  /** 這期開出的號碼：標底色；含有這些號碼的列即使在 20 列之外也照樣顯示 */
  highlight?: number[]
}>()

type Key = 'value' | 'slots' | 'count'
const DEFAULT_DIR: Record<Key, SortDir> = { value: 'asc', slots: 'desc', count: 'desc' }
const sort = ref<SortState<Key>>({ key: 'value', dir: 'asc' })
function setSort(k: Key) {
  sort.value = nextSort(sort.value, k, DEFAULT_DIR)
}

const VALUE_OF: Record<Key, (g: ValueGroupRow) => number> = {
  value: g => g.value,
  slots: g => g.slots.length,
  count: g => g.count
}

const hl = computed(() => new Set(props.highlight ?? []))
const isDrawn = (n: number): boolean => hl.value.has(n)
const hasDrawn = (g: ValueGroupRow): boolean => g.slots.some(s => s.prizes.some(isDrawn))

const sorted = computed(() => sortRows(props.groups, VALUE_OF[sort.value.key], sort.value.dir, g => g.value))
const showAll = ref(false)
const visible = computed(() => (showAll.value ? sorted.value : sorted.value.filter((g, i) => i < ROW_LIMIT || hasDrawn(g))))

const GRID = 'grid grid-cols-[auto_auto_minmax(0,1fr)] sm:grid-cols-[4rem_3.5rem_3.5rem_minmax(0,1fr)] gap-x-3'
</script>

<template>
  <div class="text-sm">
    <div
      class="hidden sm:grid items-center bg-elevated px-3 py-2 text-xs text-muted"
      :class="GRID"
    >
      <span><DrawsSortButton
        label="值"
        :active="sort.key === 'value'"
        :dir="sort.dir"
        @click="setSort('value')"
      /></span>
      <span><DrawsSortButton
        label="格數"
        :active="sort.key === 'slots'"
        :dir="sort.dir"
        @click="setSort('slots')"
      /></span>
      <span><DrawsSortButton
        label="顆數"
        :active="sort.key === 'count'"
        :dir="sort.dir"
        @click="setSort('count')"
      /></span>
      <span>各格（隔期｜剩餘獎號）</span>
    </div>
    <div class="flex flex-wrap items-center gap-1 bg-elevated px-3 py-2 text-xs text-muted sm:hidden">
      <span class="mr-1">排序</span>
      <DrawsSortButton
        label="值"
        :active="sort.key === 'value'"
        :dir="sort.dir"
        @click="setSort('value')"
      />
      <DrawsSortButton
        label="格數"
        :active="sort.key === 'slots'"
        :dir="sort.dir"
        @click="setSort('slots')"
      />
      <DrawsSortButton
        label="顆數"
        :active="sort.key === 'count'"
        :dir="sort.dir"
        @click="setSort('count')"
      />
    </div>

    <div
      v-for="g in visible"
      :key="`v-${g.value}`"
      class="items-baseline gap-y-1.5 border-t border-default px-3 py-2.5 even:bg-elevated/40"
      :class="[GRID, hasDrawn(g) ? 'shadow-[inset_4px_0_0_var(--color-amber-400)]' : '']"
    >
      <span class="font-mono text-lg font-black leading-none text-highlighted">
        <span class="mr-1 text-xs font-normal text-dimmed sm:hidden">值</span>{{ g.value }}
      </span>
      <span class="font-mono text-muted">
        <span class="mr-0.5 text-xs text-dimmed sm:hidden">格</span>{{ g.slots.length }}
      </span>
      <span class="font-mono text-muted">
        <span class="mr-0.5 text-xs text-dimmed sm:hidden">顆</span>{{ g.count }}
      </span>
      <div class="col-span-full flex flex-wrap gap-1.5 sm:col-span-1">
        <span
          v-for="s in g.slots"
          :key="`v-${g.value}-${s.period}`"
          class="inline-flex flex-wrap items-baseline gap-x-1.5 rounded-md border border-default bg-default px-2 py-0.5 font-mono"
        >
          <span class="text-xs text-muted">隔{{ s.period }}</span>
          <template v-if="s.prizes.length > 0">
            <span
              v-for="n in s.prizes"
              :key="n"
              class="font-semibold"
              :class="isDrawn(n) ? 'rounded bg-amber-400 px-1 text-black' : 'text-highlighted'"
            >{{ pad2(n) }}</span>
          </template>
          <span
            v-else
            class="text-dimmed"
          >—</span>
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
        {{ showAll ? '收起' : `顯示全部 ${sorted.length} 列` }}
      </UButton>
    </div>
  </div>
</template>
