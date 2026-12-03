<script setup lang="ts">
/**
 * 可點的欄位標題：點了換排法，再點一次方向反過來（2026-12-03）。
 */
import type { SortDir } from '~/utils/draws-sort'

defineProps<{
  label: string
  active: boolean
  dir: SortDir
}>()

defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center gap-0.5 rounded px-1 py-0.5 transition-colors hover:bg-accented hover:text-highlighted focus-visible:outline-2 focus-visible:outline-primary"
    :class="active ? 'bg-primary/10 font-semibold text-primary' : ''"
    :aria-pressed="active"
    @click="$emit('click')"
  >
    <span>{{ label }}</span>
    <UIcon
      :name="active ? (dir === 'asc' ? 'i-lucide-arrow-up' : 'i-lucide-arrow-down') : 'i-lucide-arrow-up-down'"
      class="size-3 shrink-0"
      :class="active ? '' : 'opacity-40'"
    />
  </button>
</template>
