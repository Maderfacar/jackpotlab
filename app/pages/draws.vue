<script setup lang="ts">
/**
 * 開獎號碼（2026-12-03 改版，使用者拍板）：
 * - 拿掉「各期獎號列表」分頁與內容；分頁：隔期狀態、值分組、獎號關聯、尾數（不再藏在「顯示原始分析」開關後面）。
 * - 值分組：隔期格依目前的值 0、1、2…分組，列出各格剩下的獎號（與隔期狀態同一份資料）。
 *   下面再列前 10 期：開出的號碼各自的值，點開看那期開獎前的值盤面（2026-12-04）。
 * - 三個表都不出現左右捲動或格子內捲動；手機每列改成兩行。
 * - 點欄位標題換排法；一開始顯示前 20 列，其餘按「顯示全部」展開。
 */
import { BINGO_LIVE_ENABLED, CA_FANTASY5, GAME_IDS, drawsTabMeta, type StoredGameId } from '~~/shared/lotto/games'
import type { DrawQueryResponse } from '~~/shared/lotto/types'
import {
  type AnalysisState, type AnalysisDrawInput, type HistoryEntry,
  hydrateFromDraws, applyNewDraws, loadState, saveState, stateKey,
  sweepStaleAnalysisStorage,
  defaultD, defaultN, clampD, clampN, averageOfCsvFirst
} from '~/utils/analysis'
import { monthDay, shortTerm, type TailRow } from '~/utils/draws-format'
import { groupByValue, pastBoards } from '~/utils/value-groups'

definePageMeta({
  title: '開獎號碼'
})

type SubTabValue = 'periods' | 'values' | 'relations' | 'tails'

const gameId = ref<StoredGameId>('lotto539')
const subTab = ref<SubTabValue>('periods')

const game = computed(() => drawsTabMeta(gameId.value))
const isBingo = computed(() => gameId.value === 'bingo_bingo')
/** 加州天天樂（2026-10-13 使用者：放在 539 旁邊）：只讀資料庫，資料來自第三方網站 */
const isCa = computed(() => gameId.value === CA_FANTASY5)
/** 賓果一年上萬期、加州是 YYYYMMDD：期數照原樣 */
const rawTerm = computed(() => isBingo.value || isCa.value)

const TAB_ORDER: StoredGameId[] = ['lotto539', CA_FANTASY5, ...GAME_IDS.filter(id => id !== 'lotto539')]
const tabs = TAB_ORDER.map(id => ({
  label: drawsTabMeta(id).name,
  value: id,
  description: drawsTabMeta(id).cadenceLabel
}))

const subTabItems: Array<{ label: string, value: SubTabValue }> = [
  { label: '隔期狀態', value: 'periods' },
  { label: '值分組', value: 'values' },
  { label: '獎號關聯', value: 'relations' },
  { label: '尾數', value: 'tails' }
]

function todayInTaipei(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date())
}

// ---------- D / N preferences ----------

const depthD = ref(defaultD(gameId.value))
const rangeN = ref(defaultN())

function loadDNFor(g: StoredGameId) {
  if (typeof window === 'undefined') {
    depthD.value = defaultD(g)
    rangeN.value = defaultN()
    return
  }
  const dRaw = window.localStorage.getItem(`jackpotlab-d-${g}`)
  const nRaw = window.localStorage.getItem(`jackpotlab-n-${g}`)
  const d = dRaw ? Number.parseInt(dRaw, 10) : Number.NaN
  const n = nRaw ? Number.parseInt(nRaw, 10) : Number.NaN
  depthD.value = Number.isFinite(d) ? clampD(d) : defaultD(g)
  rangeN.value = Number.isFinite(n) ? clampN(n) : defaultN()
}

function saveDN(g: StoredGameId, d: number, n: number) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(`jackpotlab-d-${g}`, String(d))
  window.localStorage.setItem(`jackpotlab-n-${g}`, String(n))
}

// ---------- Analysis state ----------

const analysisState = shallowRef<AnalysisState | null>(null)
/** 這次灌入的開獎紀錄（舊→新），用來重算前 10 期當時的值盤面 */
const analysisInputs = shallowRef<AnalysisDrawInput[]>([])
const analysisLoading = ref(false)
const analysisError = ref<string | null>(null)

async function hydrateAnalysis() {
  if (typeof window === 'undefined') return
  const g = gameId.value
  const d = depthD.value
  const n = rangeN.value

  analysisLoading.value = true
  analysisError.value = null

  try {
    const res = await $fetch<DrawQueryResponse>(`/api/draws/${g}/recent`, {
      params: { limit: d }
    })
    const drawsAsc = [...res.results].sort((a, b) => a.drawTerm - b.drawTerm)
    const inputs: AnalysisDrawInput[] = drawsAsc.map((r) => {
      // 賓果的「中央彩球」(special) 本來就是 20 主號之一，直接 push 會 dup。
      // 用 Set 去重 — 對 539（無 special）、大樂透、威力彩都無副作用。
      const merged = r.special != null ? [...r.numbers, r.special] : r.numbers
      return {
        drawTerm: r.drawTerm,
        drawDate: r.drawDate,
        prizes: [...new Set(merged)]
      }
    })

    analysisInputs.value = inputs
    const cached = loadState(g, n)
    if (cached && cached.lastProcessedTerm != null) {
      const last = cached.lastProcessedTerm
      const next = applyNewDraws(cached, inputs.filter(x => x.drawTerm > last))
      analysisState.value = next
      saveState(next)
    } else {
      const next = hydrateFromDraws(g, n, inputs)
      analysisState.value = next
      saveState(next)
    }
  } catch (e) {
    analysisError.value = e instanceof Error ? e.message : 'unknown error'
  } finally {
    analysisLoading.value = false
  }
}

/**
 * 重新整理：慢彩種的 recent 只讀 Firestore 鏡像，先觸發一次現抓把最新一期寫進去；
 * 賓果打一次「今天」的 by-date（那條路徑對今天會強制現抓）；加州沒有上游可現抓。
 * 上游抖動時不阻塞畫面，照樣讀資料庫。
 */
async function refresh() {
  try {
    if (isBingo.value) {
      await $fetch(`/api/draws/bingo_bingo/by-date?date=${todayInTaipei()}`)
    } else if (!isCa.value) {
      await $fetch(`/api/admin/scrape/${gameId.value}`, { method: 'POST' })
    }
  } catch {
    // 退回讀資料庫
  }
  await hydrateAnalysis()
}

function commitDepthD(rawVal: number | string) {
  const num = typeof rawVal === 'string' ? Number.parseInt(rawVal, 10) : rawVal
  const clamped = clampD(Number.isFinite(num) ? num : defaultD(gameId.value))
  depthD.value = clamped
  saveDN(gameId.value, clamped, rangeN.value)
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(stateKey(gameId.value, rangeN.value))
  }
  hydrateAnalysis()
}

function commitRangeN(rawVal: number | string) {
  const num = typeof rawVal === 'string' ? Number.parseInt(rawVal, 10) : rawVal
  const clamped = clampN(Number.isFinite(num) ? num : defaultN())
  if (clamped === rangeN.value) return
  rangeN.value = clamped
  saveDN(gameId.value, depthD.value, clamped)
  hydrateAnalysis()
}

watch(gameId, async (g) => {
  loadDNFor(g)
  await hydrateAnalysis()
})

onMounted(() => {
  sweepStaleAnalysisStorage()
  loadDNFor(gameId.value)
  hydrateAnalysis()
})

// ---------- Live refresh (bingo only) ----------

const BINGO_REFRESH_SEC = 60
const remainingSec = ref(BINGO_REFRESH_SEC)
const isLive = computed(() => BINGO_LIVE_ENABLED && isBingo.value)

if (import.meta.client) {
  let timer: ReturnType<typeof setInterval> | null = null
  const stop = () => {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }
  watchEffect(() => {
    stop()
    if (!isLive.value) return
    remainingSec.value = BINGO_REFRESH_SEC
    timer = setInterval(() => {
      remainingSec.value -= 1
      if (remainingSec.value <= 0) {
        refresh()
        remainingSec.value = BINGO_REFRESH_SEC
      }
    }, 1000)
  })
  onBeforeUnmount(stop)
}

// ---------- Derived views ----------

/** 日期紅字（hasEverMatched）僅適用 539 / 大樂透 / 威力彩；賓果不上紅字。 */
const showDateRed = computed(() => !isBingo.value)

const latest = computed<HistoryEntry | null>(() => analysisState.value?.history.at(-1) ?? null)

const periodsRows = computed(() => analysisState.value?.periods ?? [])
const periodsAverage = computed(() => averageOfCsvFirst(periodsRows.value))
const valueGroups = computed(() => groupByValue(periodsRows.value))

/** 值分組「前 10 期」：只在打開值分組分頁時才算 */
const PAST_BOARDS = 10
const recentBoards = computed(() => (subTab.value === 'values'
  ? pastBoards(gameId.value, rangeN.value, analysisInputs.value, PAST_BOARDS)
  : []))

const relationsRows = computed(() => {
  const h = analysisState.value?.history ?? []
  return h.filter(x => x.periods !== undefined).slice(-rangeN.value).reverse()
})

const tailsRows = computed<TailRow[]>(() => {
  const h = analysisState.value?.history ?? []
  const start = Math.max(0, h.length - rangeN.value)
  return h.slice(start).map((row, i) => ({
    ...row,
    streakDigits: streakTailDigits(h[start + i - 1], row)
  })).reverse()
})

const isEmpty = computed(() => {
  if (subTab.value === 'periods' || subTab.value === 'values') return periodsRows.value.length === 0
  if (subTab.value === 'relations') return relationsRows.value.length === 0
  return tailsRows.value.length === 0
})

function parsePrizes(csv: string): number[] {
  return csv ? csv.split(',').map(Number) : []
}

/**
 * 連莊尾：上一期（時間較早）該尾數開 2 顆以上，這期該尾數只開 1 顆，
 * 而且這顆就是上一期開過的號碼（例：上期 01、11 → 這期 01 或 11；21、31 不算）。
 */
function streakTailDigits(prev: HistoryEntry | undefined, row: HistoryEntry): Set<number> {
  const digits = new Set<number>()
  if (!prev) return digits
  const prevPrizes = new Set(parsePrizes(prev.prizes))
  for (const p of parsePrizes(row.prizes)) {
    const d = p % 10
    if ((prev.tails[d] ?? 0) >= 2 && row.tails[d] === 1 && prevPrizes.has(p)) digits.add(d)
  }
  return digits
}

const noteOpen = ref(false)
</script>

<template>
  <UContainer class="pt-10 pb-24 space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div class="space-y-2">
        <h1 class="text-3xl font-semibold tracking-tight">
          開獎號碼
        </h1>
        <p class="text-sm text-muted">
          資料來源：{{ isCa ? '加州天天樂來自第三方網站 lotterycorner、lottery.net、lotteryusa（兩家一致才收；官方網站從台灣連不上）' : '台灣彩券 taiwanlottery.com' }}
        </p>
      </div>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-refresh-cw"
        :loading="analysisLoading"
        @click="refresh"
      >
        重新整理
      </UButton>
    </header>

    <UCard>
      <div class="space-y-4">
        <UTabs
          v-model="gameId"
          :items="tabs"
          :unmount-on-hide="false"
          variant="link"
          color="primary"
          :ui="{ list: 'flex-wrap' }"
        />

        <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
          <UBadge
            color="neutral"
            variant="subtle"
          >
            {{ game.drawSchedule }}
          </UBadge>
          <UBadge
            v-if="latest"
            color="neutral"
            variant="subtle"
            icon="i-lucide-calendar"
          >
            最新一期 {{ shortTerm(latest.issue, rawTerm) }}（{{ monthDay(latest.date) }}）
          </UBadge>
          <UBadge
            v-if="isLive"
            color="warning"
            variant="subtle"
            class="animate-pulse"
          >
            <span class="inline-flex items-center gap-1 font-mono">
              <span class="size-1.5 rounded-full bg-warning" />
              LIVE · {{ String(remainingSec).padStart(2, '0') }}s 後更新
            </span>
          </UBadge>
        </div>

        <USeparator />

        <div class="flex flex-wrap items-center justify-between gap-3">
          <UTabs
            v-model="subTab"
            :items="subTabItems"
            :unmount-on-hide="false"
            variant="pill"
            color="neutral"
            size="sm"
            :content="false"
          />
          <div class="flex flex-wrap items-center gap-3 text-xs">
            <label class="flex items-center gap-2">
              <span class="text-muted">D 灌入深度</span>
              <UInput
                :model-value="depthD"
                type="number"
                size="xs"
                min="1"
                max="5000"
                class="w-20"
                @change="(e: Event) => commitDepthD((e.target as HTMLInputElement).value)"
              />
            </label>
            <label class="flex items-center gap-2">
              <span class="text-muted">N 隔期數量</span>
              <UInput
                :model-value="rangeN"
                type="number"
                size="xs"
                min="1"
                max="200"
                class="w-16"
                @change="(e: Event) => commitRangeN((e.target as HTMLInputElement).value)"
              />
            </label>
            <UBadge
              v-if="analysisLoading"
              color="info"
              variant="subtle"
              size="sm"
              class="animate-pulse"
            >
              分析中…
            </UBadge>
          </div>
        </div>
      </div>
    </UCard>

    <UAlert
      v-if="analysisError"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="`分析載入失敗：${analysisError}`"
    />

    <div
      v-if="isEmpty"
      class="rounded-lg border border-dashed border-default p-8 text-center text-sm text-muted"
    >
      <p>{{ analysisLoading ? '分析資料載入中…' : '資料不足' }}</p>
    </div>

    <div
      v-else-if="subTab === 'values'"
      class="space-y-6"
    >
      <UCard :ui="{ root: 'overflow-hidden', header: 'px-3 py-2.5 sm:px-3', body: 'p-0 sm:p-0' }">
        <template #header>
          <p class="text-sm font-semibold">
            目前的值盤面<span
              v-if="latest"
              class="ml-2 font-normal text-muted"
            >第 {{ shortTerm(latest.issue, rawTerm) }} 期開完</span>
          </p>
        </template>
        <DrawsValueGroupsTable :groups="valueGroups" />
      </UCard>
      <UCard
        v-if="recentBoards.length > 0"
        :ui="{ root: 'overflow-hidden', header: 'px-3 py-2.5 sm:px-3', body: 'p-0 sm:p-0' }"
      >
        <template #header>
          <p class="text-sm font-semibold">
            前 {{ recentBoards.length }} 期<span class="ml-2 font-normal text-muted">開出的號碼各自的值；點一期展開那期開獎前的值盤面</span>
          </p>
        </template>
        <DrawsPastBoards
          :boards="recentBoards"
          :raw-term="rawTerm"
        />
      </UCard>
    </div>

    <UCard
      v-else
      :ui="{ root: 'overflow-hidden', body: 'p-0 sm:p-0' }"
    >
      <DrawsPeriodsTable
        v-if="subTab === 'periods'"
        :rows="periodsRows"
        :average="periodsAverage"
        :show-date-red="showDateRed"
        :raw-term="rawTerm"
      />
      <DrawsRelationsTable
        v-else-if="subTab === 'relations'"
        :rows="relationsRows"
        :raw-term="rawTerm"
      />
      <DrawsTailsTable
        v-else
        :rows="tailsRows"
        :raw-term="rawTerm"
      />
    </UCard>

    <!-- 便條紙：平常收成右下角按鈕，點開才蓋住畫面（同 /gapfilter 碰數） -->
    <div class="fixed right-4 bottom-4 z-40">
      <UButton
        icon="i-lucide-sticky-note"
        size="lg"
        color="neutral"
        class="rounded-full shadow-lg"
        @click="noteOpen = true"
      >
        便條
      </UButton>
    </div>
    <USlideover
      v-model:open="noteOpen"
      title="便條紙"
      description="打字自動存在這台裝置"
      :ui="{ body: 'p-0 sm:p-0' }"
    >
      <template #body>
        <DrawsStickyNotes />
      </template>
    </USlideover>
  </UContainer>
</template>
