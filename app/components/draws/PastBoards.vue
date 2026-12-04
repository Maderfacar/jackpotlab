<script setup lang="ts">
/**
 * 值分組：前 10 期（2026-12-04 使用者）。每期列出開出的號碼與各自的值；
 * 點一期展開「這期開獎前」的值盤面，開出的號碼標黃底。可同時展開多期對照。
 */
import { monthDay, shortTerm } from '~/utils/draws-format'
import { pad2 } from '~/utils/overview-format'
import type { PastBoard } from '~/utils/value-groups'

defineProps<{
  boards: PastBoard[]
  rawTerm: boolean
}>()

const open = ref<Set<string>>(new Set())
function toggle(issue: string) {
  const next = new Set(open.value)
  if (next.has(issue)) next.delete(issue)
  else next.add(issue)
  open.value = next
}
</script>

<template>
  <div class="text-sm">
    <div
      v-for="b in boards"
      :key="b.issue"
      class="border-t border-default first:border-t-0"
    >
      <button
        type="button"
        class="grid w-full grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2.5 text-left transition-colors hover:bg-elevated/60 sm:grid-cols-[5.5rem_3.5rem_minmax(0,1fr)_auto]"
        :aria-expanded="open.has(b.issue)"
        @click="toggle(b.issue)"
      >
        <span class="font-mono font-semibold text-highlighted">{{ shortTerm(b.issue, rawTerm) }}</span>
        <span class="font-mono text-muted">{{ monthDay(b.date) }}</span>
        <span class="order-last col-span-full flex flex-wrap gap-1.5 sm:order-none sm:col-span-1">
          <span
            v-for="d in b.drawn"
            :key="d.n"
            class="flex min-w-10 flex-col items-center rounded-md bg-amber-400/15 px-1.5 py-0.5 font-mono leading-tight"
          >
            <span class="font-bold text-highlighted">{{ pad2(d.n) }}</span>
            <span class="text-[11px] text-amber-600 dark:text-amber-400">值{{ d.value ?? '—' }}</span>
          </span>
        </span>
        <UIcon
          :name="open.has(b.issue) ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
          class="size-4 justify-self-end text-muted"
        />
      </button>
      <div
        v-if="open.has(b.issue)"
        class="border-t border-dashed border-default"
      >
        <p class="px-3 pt-2 text-xs text-muted">
          第 {{ shortTerm(b.issue, rawTerm) }} 期開獎前的值盤面（黃底＝這期開出的號碼）
        </p>
        <DrawsValueGroupsTable
          :groups="b.groups"
          :highlight="b.drawn.map(d => d.n)"
        />
      </div>
    </div>
  </div>
</template>
