<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import {
  AlertTriangle,
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  MapPin,
  MonitorSmartphone,
  Navigation,
  RefreshCw,
  Route,
  Search,
  X,
} from 'lucide-vue-next'
import {
  formatDisplayDate,
  formatDisplayTime,
  getErrorMessage,
  getTodayDateString,
  showError,
} from '@/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import {
  type DailyUserSessionSummary,
  fetchDailyUserSessions,
  fetchUserDayTimeline,
  type GpsPermissionStatus,
  type RequestLocationInfo,
  type SessionLocationBadge,
  type UserDayTimelineResponse,
  type UserSessionTimelineItem,
} from '@/services/user-session.service'

const filterDate = ref(getTodayDateString())
const searchAccount = ref('')
const sessions = ref<DailyUserSessionSummary[]>([])
const isLoadingList = ref(false)

const selectedSession = ref<DailyUserSessionSummary | null>(null)
const timeline = ref<UserDayTimelineResponse | null>(null)
const isLoadingTimeline = ref(false)

const activeCategory = ref<'all' | 'action' | 'navigate' | 'query'>('all')
const timelineKeyword = ref('')
const newestFirst = ref(false)
const expandedLogIds = ref<Record<string, boolean>>({})
const detailSectionRef = ref<HTMLElement | null>(null)

function cleanLocationLabel(label?: string): string {
  if (!label) return ''
  return label.replace(/^(?:IP:\s*)+/i, '').trim()
}

function getSessionLocationBadges(item: DailyUserSessionSummary): SessionLocationBadge[] {
  if (item.locationBadges?.length) {
    return item.locationBadges.map((b) => ({
      source: b.source,
      label: cleanLocationLabel(b.label),
    }))
  }
  return (item.locations ?? [])
    .map((loc) => cleanLocationLabel(loc))
    .filter(Boolean)
    .map((label) => ({
      source: /^\d{1,3}(?:\.\d{1,3}){3}$/.test(label) ? 'ip' : item.hasGps ? 'gps' : 'ip',
      label,
    }))
}

function formatGpsStatusVi(perm?: GpsPermissionStatus): string {
  switch (perm) {
    case 'granted':
      return 'Đã cấp GPS'
    case 'denied':
      return 'Từ chối quyền GPS'
    case 'unavailable':
      return 'Thiết bị tắt Vị trí'
    case 'timeout':
      return 'Quá thời gian chờ GPS'
    case 'prompt':
      return 'Chưa xác nhận GPS'
    default:
      return ''
  }
}

const selectedKey = computed(() =>
  selectedSession.value
    ? `${selectedSession.value.date}:${selectedSession.value.userId}`
    : null,
)

const latestSampleLog = computed(() => {
  const items = timeline.value?.items ?? []
  if (!items.length) return null
  return items[items.length - 1]
})

const categoryCounts = computed(() => {
  const allItems = timeline.value?.items ?? []
  let action = 0
  let navigate = 0
  let query = 0
  for (const item of allItems) {
    if (item.method === 'NAVIGATE') navigate += 1
    else if (item.method === 'GET') query += 1
    else action += 1
  }
  return {
    all: allItems.length,
    action,
    navigate,
    query,
  }
})

const filteredTimelineItems = computed(() => {
  const raw = timeline.value?.items ?? []
  const kw = timelineKeyword.value.trim().toLowerCase()

  const filtered = raw.filter((item) => {
    if (activeCategory.value === 'navigate' && item.method !== 'NAVIGATE') {
      return false
    }
    if (activeCategory.value === 'query' && item.method !== 'GET') {
      return false
    }
    if (
      activeCategory.value === 'action' &&
      (item.method === 'GET' || item.method === 'NAVIGATE')
    ) {
      return false
    }

    if (!kw) return true

    return (
      item.actionLabel.toLowerCase().includes(kw) ||
      (item.detail?.toLowerCase().includes(kw) ?? false) ||
      item.clientRoute.toLowerCase().includes(kw) ||
      item.endpoint.toLowerCase().includes(kw) ||
      item.device.toLowerCase().includes(kw) ||
      item.browser.toLowerCase().includes(kw) ||
      (item.location?.label.toLowerCase().includes(kw) ?? false) ||
      (item.ip?.toLowerCase().includes(kw) ?? false)
    )
  })

  return newestFirst.value ? [...filtered].reverse() : filtered
})

function toggleExpandLog(id: string) {
  expandedLogIds.value = {
    ...expandedLogIds.value,
    [id]: !expandedLogIds.value[id],
  }
}

function googleMapsUrl(loc?: RequestLocationInfo): string | null {
  if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') {
    return null
  }
  return `https://www.google.com/maps?q=${loc.lat},${loc.lng}`
}

async function loadSessions() {
  isLoadingList.value = true
  try {
    const data = await fetchDailyUserSessions({
      date: filterDate.value.trim() || undefined,
      search: searchAccount.value.trim() || undefined,
      page: 1,
      limit: 100,
    })
    sessions.value = data.items ?? []

    if (selectedSession.value) {
      const stillExists = sessions.value.find(
        (s) =>
          s.date === selectedSession.value?.date &&
          s.userId === selectedSession.value?.userId,
      )
      if (stillExists) {
        selectedSession.value = stillExists
      } else {
        selectedSession.value = null
        timeline.value = null
      }
    }
  } catch (error) {
    showError(getErrorMessage(error) || 'Không tải được danh sách phiên làm việc')
  } finally {
    isLoadingList.value = false
  }
}

async function handleSelectSession(item: DailyUserSessionSummary) {
  selectedSession.value = item
  isLoadingTimeline.value = true
  activeCategory.value = 'all'
  timelineKeyword.value = ''
  expandedLogIds.value = {}

  void nextTick(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      detailSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  })

  try {
    timeline.value = await fetchUserDayTimeline(item.userId, {
      date: item.date,
    })
  } catch (error) {
    showError(getErrorMessage(error) || 'Không tải được chi tiết phiên làm việc')
  } finally {
    isLoadingTimeline.value = false
  }
}

async function refreshCurrentTimeline() {
  if (!selectedSession.value) return
  isLoadingTimeline.value = true
  try {
    timeline.value = await fetchUserDayTimeline(selectedSession.value.userId, {
      date: selectedSession.value.date,
    })
  } catch (error) {
    showError(getErrorMessage(error) || 'Không tải được chi tiết phiên làm việc')
  } finally {
    isLoadingTimeline.value = false
  }
}

function clearDateFilter() {
  filterDate.value = ''
  void loadSessions()
}

function setTodayFilter() {
  filterDate.value = getTodayDateString()
  void loadSessions()
}

function methodBadgeClass(item: UserSessionTimelineItem): string {
  if (item.method === 'NAVIGATE') {
    return 'border-violet-200 bg-violet-50 text-violet-700'
  }
  if (item.method === 'LOCATION') {
    return 'border-teal-200 bg-teal-50 text-teal-700'
  }
  if (item.method === 'POST') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }
  if (item.method === 'PATCH' || item.method === 'PUT') {
    return 'border-amber-200 bg-amber-50 text-amber-700'
  }
  if (item.method === 'DELETE') {
    return 'border-rose-200 bg-rose-50 text-rose-700'
  }
  return 'border-sky-200 bg-sky-50 text-sky-700'
}

function statusBadgeClass(code: number): string {
  if (code >= 500) return 'border-rose-300 bg-rose-50 text-rose-700'
  if (code >= 400) return 'border-amber-300 bg-amber-50 text-amber-700'
  return 'border-slate-200 bg-slate-50 text-slate-600'
}

onMounted(() => {
  void loadSessions()
})
</script>

<template>
  <div class="space-y-5">
    <Card>
      <CardHeader class="flex flex-row items-start justify-between gap-2 pb-3 sm:pb-6">
        <div class="min-w-0">
          <CardTitle class="text-base sm:text-lg">Quản lý phiên làm việc</CardTitle>
          <CardDescription class="mt-0.5 text-xs sm:text-sm">
            Theo dõi hoạt động, router, thiết bị, vị trí (IP / GPS) và request của user theo ngày.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" class="shrink-0" :disabled="isLoadingList" @click="loadSessions">
          <RefreshCw class="size-3.5 sm:size-4" :class="cn(isLoadingList && 'animate-spin')" />
          <span class="hidden sm:inline">Tải lại</span>
        </Button>
      </CardHeader>

      <CardContent class="space-y-3.5 sm:space-y-4">
        <form
          class="flex flex-col gap-2.5 sm:flex-row sm:items-end"
          @submit.prevent="loadSessions"
        >
          <div class="space-y-1">
            <label class="text-xs font-medium text-muted-foreground" for="session-date">
              Ngày làm việc
            </label>
            <div class="flex items-center gap-1.5">
              <Input
                id="session-date"
                v-model="filterDate"
                type="date"
                class="h-9 flex-1 sm:h-10 sm:w-44 sm:flex-none"
              />
              <Button
                v-if="filterDate"
                type="button"
                variant="outline"
                size="sm"
                class="h-9 shrink-0 px-2.5 text-xs sm:h-10"
                @click="clearDateFilter"
              >
                Tất cả ngày
              </Button>
              <Button
                v-else
                type="button"
                variant="outline"
                size="sm"
                class="h-9 shrink-0 px-2.5 text-xs sm:h-10"
                @click="setTodayFilter"
              >
                Hôm nay
              </Button>
            </div>
          </div>

          <div class="min-w-0 flex-1 space-y-1">
            <label class="text-xs font-medium text-muted-foreground" for="session-account">
              Tài khoản / Nhân viên
            </label>
            <div class="flex items-center gap-2">
              <div class="relative min-w-0 flex-1">
                <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="session-account"
                  v-model="searchAccount"
                  placeholder="Tìm phucnb, họ tên, mã NV..."
                  class="h-9 pr-8 pl-9 text-sm sm:h-10"
                />
                <button
                  v-if="searchAccount"
                  type="button"
                  class="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  @click="searchAccount = ''; loadSessions()"
                >
                  <X class="size-4" />
                </button>
              </div>

              <Button type="submit" class="h-9 shrink-0 px-4 sm:h-10" :disabled="isLoadingList">
                Lọc
              </Button>
            </div>
          </div>
        </form>

        <div v-if="isLoadingList" class="py-6 text-center text-sm text-muted-foreground">
          Đang tải danh sách phiên làm việc...
        </div>

        <div
          v-else-if="sessions.length === 0"
          class="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground"
        >
          Chưa ghi nhận phiên làm việc nào của user trong bộ lọc này.
        </div>

        <template v-else>
          <!-- Mobile cards -->
          <div class="space-y-3 md:hidden">
            <button
              v-for="item in sessions"
              :key="`${item.date}:${item.userId}`"
              type="button"
              :class="
                cn(
                  'w-full rounded-xl border p-4 text-left transition',
                  selectedKey === `${item.date}:${item.userId}`
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                    : 'hover:bg-muted/50',
                )
              "
              @click="handleSelectSession(item)"
            >
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-1.5">
                    <p class="font-mono text-sm font-bold text-primary">
                      {{ item.user.username }}
                    </p>
                    <span
                      v-if="item.emulationSuspected"
                      class="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                    >
                      <AlertTriangle class="size-3" />
                      Nghi giả lập
                    </span>
                  </div>
                  <p class="text-sm font-medium">{{ item.user.name }}</p>
                  <p class="text-xs text-muted-foreground">{{ item.user.email }}</p>
                </div>
                <Badge variant="outline">{{ formatDisplayDate(item.date) }}</Badge>
              </div>

              <div class="mt-2.5 flex flex-wrap gap-1.5">
                <span
                  v-for="dev in item.devices"
                  :key="dev"
                  class="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5 text-xs"
                >
                  <MonitorSmartphone class="size-3 text-sky-600" />
                  {{ dev }}
                </span>
                <span
                  v-for="br in item.browsers"
                  :key="br"
                  class="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5 text-xs"
                >
                  <Globe class="size-3 text-emerald-600" />
                  {{ br }}
                </span>
                <span
                  v-for="badge in getSessionLocationBadges(item).slice(0, 2)"
                  :key="`${badge.source}:${badge.label}`"
                  :class="
                    cn(
                      'inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 text-xs',
                      badge.source === 'gps'
                        ? 'border-teal-200 bg-teal-50/80 text-teal-800'
                        : 'bg-muted/40 text-foreground',
                    )
                  "
                >
                  <MapPin class="size-3 shrink-0" :class="badge.source === 'gps' ? 'text-teal-600' : 'text-rose-500'" />
                  <span class="truncate">{{ badge.source === 'gps' ? 'GPS: ' : 'IP: ' }}{{ badge.label }}</span>
                </span>
                <span
                  v-if="getSessionLocationBadges(item).length > 2"
                  class="inline-flex items-center rounded-md border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  +{{ getSessionLocationBadges(item).length - 2 }} vị trí
                </span>
              </div>

              <p class="mt-2 text-xs text-muted-foreground">
                {{ formatDisplayTime(item.firstActivityAt) }} – {{ formatDisplayTime(item.lastActivityAt) }}
                · <strong>{{ item.totalRequests }}</strong> request
                <template v-if="item.codeSubmitCount > 0">
                  · <strong class="text-sky-700">{{ item.codeSubmitCount }}</strong> lần nhập mã
                </template>
              </p>
            </button>
          </div>

          <!-- Desktop table -->
          <div class="hidden overflow-hidden rounded-xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ngày</TableHead>
                  <TableHead>Tài khoản</TableHead>
                  <TableHead>Thiết bị & Trình duyệt</TableHead>
                  <TableHead>Vị trí</TableHead>
                  <TableHead>Khung giờ</TableHead>
                  <TableHead class="text-right">Tổng hoạt động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow
                  v-for="item in sessions"
                  :key="`${item.date}:${item.userId}`"
                  :class="
                    cn(
                      'cursor-pointer transition-colors',
                      selectedKey === `${item.date}:${item.userId}`
                        ? 'bg-sky-50/80 hover:bg-sky-50'
                        : 'hover:bg-muted/50',
                    )
                  "
                  @click="handleSelectSession(item)"
                >
                  <TableCell class="whitespace-nowrap font-medium">
                    {{ formatDisplayDate(item.date) }}
                  </TableCell>
                  <TableCell>
                    <div class="flex items-center gap-2">
                      <span class="font-mono text-sm font-bold text-primary">
                        {{ item.user.username }}
                      </span>
                      <span class="text-sm font-medium">{{ item.user.name }}</span>
                      <span
                        v-if="item.emulationSuspected"
                        title="Trình duyệt báo Mobile nhưng nền tảng phần cứng là máy tính (Win32/Mac)"
                        class="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                      >
                        <AlertTriangle class="size-3" />
                        Nghi giả lập
                      </span>
                    </div>
                    <p class="text-xs text-muted-foreground">{{ item.user.email }}</p>
                  </TableCell>
                  <TableCell>
                    <div class="flex flex-wrap gap-1.5">
                      <span
                        v-for="dev in item.devices"
                        :key="dev"
                        class="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-xs font-medium"
                      >
                        <MonitorSmartphone class="size-3 text-sky-600" />
                        {{ dev }}
                      </span>
                      <span
                        v-for="br in item.browsers"
                        :key="br"
                        class="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-xs font-medium"
                      >
                        <Globe class="size-3 text-emerald-600" />
                        {{ br }}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div v-if="getSessionLocationBadges(item).length" class="flex flex-wrap gap-1">
                      <span
                        v-for="badge in getSessionLocationBadges(item).slice(0, 2)"
                        :key="`${badge.source}:${badge.label}`"
                        :class="
                          cn(
                            'inline-flex max-w-[210px] items-center gap-1 truncate rounded-md border px-2 py-0.5 text-xs',
                            badge.source === 'gps'
                              ? 'border-teal-200 bg-teal-50/70 text-teal-800'
                              : 'bg-background text-muted-foreground',
                          )
                        "
                        :title="`${badge.source.toUpperCase()}: ${badge.label}`"
                      >
                        <MapPin class="size-3 shrink-0" :class="badge.source === 'gps' ? 'text-teal-600' : 'text-rose-500'" />
                        <span class="truncate">{{ badge.source === 'gps' ? 'GPS: ' : 'IP: ' }}{{ badge.label }}</span>
                      </span>
                      <span
                        v-if="getSessionLocationBadges(item).length > 2"
                        class="inline-flex items-center rounded-md border bg-muted/30 px-1.5 py-0.5 text-[11px] text-muted-foreground"
                      >
                        +{{ getSessionLocationBadges(item).length - 2 }}
                      </span>
                    </div>
                    <span v-else class="text-xs text-muted-foreground">—</span>
                  </TableCell>
                  <TableCell class="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {{ formatDisplayTime(item.firstActivityAt) }} – {{ formatDisplayTime(item.lastActivityAt) }}
                  </TableCell>
                  <TableCell class="text-right">
                    <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
                      <Badge variant="secondary">
                        {{ item.totalRequests }} request
                      </Badge>
                      <Badge
                        v-if="item.codeSubmitCount > 0"
                        variant="outline"
                        class="border-sky-200 bg-sky-50 text-sky-700"
                      >
                        {{ item.codeSubmitCount }} nhập mã
                      </Badge>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </template>
      </CardContent>
    </Card>

    <!-- Detailed Session Timeline -->
    <div v-if="selectedSession" ref="detailSectionRef" class="scroll-mt-16">
    <Card>
      <CardHeader class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle class="flex flex-wrap items-center gap-2">
            <span>Chi tiết phiên làm việc:</span>
            <span class="font-mono text-primary">{{ selectedSession.user.username }}</span>
            <span class="text-base font-normal text-muted-foreground">
              ({{ selectedSession.user.name }} · {{ formatDisplayDate(selectedSession.date) }})
            </span>
          </CardTitle>
          <CardDescription class="mt-1">
            Toàn bộ lịch sử chuyển màn hình (router), thông số trình duyệt, vị trí và các request đã thực hiện trong ngày.
          </CardDescription>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            @click="newestFirst = !newestFirst"
          >
            <ArrowDownUp class="size-3.5" />
            {{ newestFirst ? 'Mới → Cũ' : 'Cũ → Mới (Theo phiên)' }}
          </Button>
          <Button
            variant="outline"
            size="sm"
            :disabled="isLoadingTimeline"
            @click="refreshCurrentTimeline"
          >
            <RefreshCw class="size-3.5" :class="cn(isLoadingTimeline && 'animate-spin')" />
            Cập nhật
          </Button>
        </div>
      </CardHeader>

      <CardContent class="space-y-4">
        <!-- Environment & Location Overview Box from latest activity in this session -->
        <div
          v-if="latestSampleLog"
          class="rounded-xl border bg-muted/25 p-3.5 text-xs"
        >
          <p class="mb-2 font-semibold text-foreground">
            Thông tin môi trường trình duyệt & vị trí gần nhất trong phiên
          </p>
          <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <span class="text-muted-foreground">Thiết bị / Hệ điều hành:</span>
              <span class="ml-1 font-medium text-foreground">
                {{ latestSampleLog.device }} · {{ latestSampleLog.os || latestSampleLog.browserInfo?.os || '—' }}
              </span>
            </div>
            <div>
              <span class="text-muted-foreground">Trình duyệt đầy đủ:</span>
              <span class="ml-1 font-medium text-foreground">
                {{ latestSampleLog.browserInfo?.fullBrowser || latestSampleLog.browser }}
              </span>
            </div>
            <div v-if="latestSampleLog.browserInfo?.screen">
              <span class="text-muted-foreground">Màn hình / Viewport:</span>
              <span class="ml-1 font-mono font-medium text-foreground">
                {{ latestSampleLog.browserInfo.screen }} (VP {{ latestSampleLog.browserInfo.viewport }}, {{ latestSampleLog.browserInfo.dpr || 1 }}x)
              </span>
            </div>
            <div v-if="latestSampleLog.browserInfo?.platform !== undefined">
              <span class="text-muted-foreground">Phần cứng / Cảm ứng:</span>
              <span class="ml-1 font-mono font-medium text-foreground">
                {{ latestSampleLog.browserInfo.platform || '—' }} · {{ latestSampleLog.browserInfo.touchPoints ?? 0 }} điểm chạm
              </span>
              <span
                v-if="latestSampleLog.browserInfo.emulationSuspected"
                class="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
              >
                Nghi F12 giả lập
              </span>
            </div>
            <div>
              <span class="text-muted-foreground">Mạng / Múi giờ / Ngôn ngữ:</span>
              <span class="ml-1 font-medium text-foreground">
                {{
                  [
                    latestSampleLog.browserInfo?.network,
                    latestSampleLog.browserInfo?.timezone,
                    latestSampleLog.browserInfo?.language,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'
                }}
              </span>
            </div>
            <div>
              <span class="text-muted-foreground">IP & Vị trí:</span>
              <span class="ml-1 font-medium text-foreground">
                {{ latestSampleLog.ip || '—' }}
                <template v-if="latestSampleLog.location">
                  · [{{ latestSampleLog.location.source.toUpperCase() }}] {{ latestSampleLog.location.label }}
                  <template v-if="latestSampleLog.location.isp"> ({{ latestSampleLog.location.isp }})</template>
                </template>
              </span>
              <a
                v-if="googleMapsUrl(latestSampleLog.location)"
                :href="googleMapsUrl(latestSampleLog.location)!"
                target="_blank"
                rel="noopener noreferrer"
                class="ml-1.5 inline-flex items-center gap-0.5 font-medium text-sky-700 hover:underline"
              >
                Bản đồ
                <ExternalLink class="size-3" />
              </a>
            </div>
          </div>
          <p v-if="latestSampleLog.userAgent" class="mt-2 break-all font-mono text-[11px] text-muted-foreground">
            UA: {{ latestSampleLog.userAgent }}
          </p>
        </div>

        <!-- Category tabs & keyword filter -->
        <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex max-w-full gap-1 overflow-x-auto rounded-lg border bg-muted/40 p-1">
            <button
              type="button"
              :class="
                cn(
                  'shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3',
                  activeCategory === 'all'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )
              "
              @click="activeCategory = 'all'"
            >
              Tất cả ({{ categoryCounts.all }})
            </button>
            <button
              type="button"
              :class="
                cn(
                  'shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3',
                  activeCategory === 'action'
                    ? 'bg-background text-emerald-700 shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )
              "
              @click="activeCategory = 'action'"
            >
              Thao tác ({{ categoryCounts.action }})
            </button>
            <button
              type="button"
              :class="
                cn(
                  'shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3',
                  activeCategory === 'navigate'
                    ? 'bg-background text-violet-700 shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )
              "
              @click="activeCategory = 'navigate'"
            >
              Router ({{ categoryCounts.navigate }})
            </button>
            <button
              type="button"
              :class="
                cn(
                  'shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3',
                  activeCategory === 'query'
                    ? 'bg-background text-sky-700 shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )
              "
              @click="activeCategory = 'query'"
            >
              Tra cứu ({{ categoryCounts.query }})
            </button>
          </div>

          <div class="relative sm:w-64">
            <Search class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              v-model="timelineKeyword"
              placeholder="Lọc mã, router, vị trí, IP..."
              class="h-9 pl-8 text-xs"
            />
          </div>
        </div>

        <div v-if="isLoadingTimeline" class="py-8 text-center text-sm text-muted-foreground">
          Đang tải toàn bộ nhật ký phiên làm việc...
        </div>

        <div
          v-else-if="!filteredTimelineItems.length"
          class="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground"
        >
          Không có hoạt động nào khớp với bộ lọc hiện tại.
        </div>

        <div v-else class="space-y-2">
          <div
            v-for="log in filteredTimelineItems"
            :key="log.id"
            class="rounded-xl border bg-card px-4 py-3 transition-colors hover:bg-muted/20"
          >
            <!-- Narrative sentence -->
            <div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
              <p class="text-sm leading-relaxed">
                <span class="font-mono font-bold text-primary">
                  {{ timeline?.user.username || selectedSession.user.username }}
                </span>
                <span class="mx-1 font-semibold text-foreground">
                  {{ log.actionLabel }}
                </span>
                <span
                  v-if="log.detail"
                  class="mr-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-medium text-foreground"
                >
                  {{ log.detail }}
                </span>
                <span class="text-muted-foreground">
                  lúc
                </span>
                <span class="font-mono font-semibold tabular-nums text-foreground">
                  {{ formatDisplayTime(log.createdAt) }}
                </span>
              </p>

              <div class="flex flex-wrap items-center gap-1.5 text-xs">
                <span class="inline-flex items-center gap-1 rounded-md border bg-sky-50/70 px-2 py-0.5 font-medium text-sky-800">
                  <MonitorSmartphone class="size-3" />
                  {{ log.device }}
                </span>
                <span class="inline-flex items-center gap-1 rounded-md border bg-emerald-50/70 px-2 py-0.5 font-medium text-emerald-800">
                  <Globe class="size-3" />
                  {{ log.browser }}
                </span>
                <span
                  v-if="log.location"
                  :class="
                    cn(
                      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium',
                      log.location.source === 'gps'
                        ? 'border-teal-200 bg-teal-50/80 text-teal-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700',
                    )
                  "
                >
                  <MapPin class="size-3 shrink-0" />
                  {{ log.location.source === 'gps' ? 'GPS: ' : 'IP: ' }}{{ cleanLocationLabel(log.location.label) }}
                </span>
              </div>
            </div>

            <!-- Technical metadata row -->
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <div class="flex flex-wrap items-center gap-2">
                <span
                  v-if="log.clientRoute"
                  class="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                >
                  <Route v-if="log.method !== 'NAVIGATE'" class="size-3 text-slate-500" />
                  <Navigation v-else class="size-3 text-violet-600" />
                  Router: {{ log.clientRoute }}
                </span>

                <span
                  :class="
                    cn(
                      'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold',
                      methodBadgeClass(log),
                    )
                  "
                >
                  {{ log.method === 'NAVIGATE' ? 'ROUTER' : log.method }}
                </span>

                <span
                  v-if="log.method !== 'NAVIGATE' && log.method !== 'LOCATION'"
                  class="truncate font-mono text-[11px]"
                >
                  {{ log.endpoint }}
                </span>

                <span
                  v-if="log.method !== 'NAVIGATE' && log.method !== 'LOCATION'"
                  :class="
                    cn(
                      'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px]',
                      statusBadgeClass(log.statusCode),
                    )
                  "
                >
                  HTTP {{ log.statusCode }} · {{ log.durationMs }}ms
                </span>

                <a
                  v-if="googleMapsUrl(log.location)"
                  :href="googleMapsUrl(log.location)!"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-0.5 font-medium text-sky-700 hover:underline"
                >
                  Google Maps
                  <ExternalLink class="size-3" />
                </a>
              </div>

              <button
                type="button"
                class="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                @click="toggleExpandLog(log.id)"
              >
                <span>Chi tiết trình duyệt</span>
                <ChevronUp v-if="expandedLogIds[log.id]" class="size-3.5" />
                <ChevronDown v-else class="size-3.5" />
              </button>
            </div>

            <!-- Expandable full browser & location details -->
            <div
              v-if="expandedLogIds[log.id]"
              class="mt-2.5 grid gap-1.5 rounded-lg border bg-muted/30 p-2.5 text-[11px] sm:grid-cols-2"
            >
              <div>
                <span class="text-muted-foreground">Hệ điều hành:</span>
                <span class="ml-1 font-medium text-foreground">{{ log.os || log.browserInfo?.os || '—' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Trình duyệt đầy đủ:</span>
                <span class="ml-1 font-medium text-foreground">{{ log.browserInfo?.fullBrowser || log.browser }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Màn hình / Viewport:</span>
                <span class="ml-1 font-mono text-foreground">
                  {{ log.browserInfo?.screen || '—' }}
                  <template v-if="log.browserInfo?.viewport"> (VP {{ log.browserInfo.viewport }}, DPR {{ log.browserInfo.dpr || 1 }}x)</template>
                </span>
              </div>
              <div>
                <span class="text-muted-foreground">Phần cứng / Cảm ứng:</span>
                <span class="ml-1 font-mono text-foreground">
                  {{ log.browserInfo?.platform || '—' }} · {{ log.browserInfo?.touchPoints ?? 0 }} touch
                </span>
              </div>
              <div>
                <span class="text-muted-foreground">Mạng / Múi giờ / Ngôn ngữ:</span>
                <span class="ml-1 text-foreground">
                  {{ [log.browserInfo?.network, log.browserInfo?.timezone, log.browserInfo?.language].filter(Boolean).join(' · ') || '—' }}
                </span>
              </div>
              <div>
                <span class="text-muted-foreground">IP & Vị trí:</span>
                <span class="ml-1 text-foreground">
                  {{ log.ip || '—' }}
                  <template v-if="log.location">
                    · {{ log.location.source === 'gps' ? 'GPS' : 'IP' }}:
                    {{ cleanLocationLabel(log.location.label) }}
                    <template v-if="log.location.isp"> ({{ log.location.isp }})</template>
                    <template v-if="log.location.accuracy"> · ±{{ log.location.accuracy }}m</template>
                    <span
                      v-if="log.location.gpsPermission && log.location.gpsPermission !== 'disabled'"
                      :class="
                        cn(
                          'ml-1 inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium',
                          log.location.gpsPermission === 'granted'
                            ? 'bg-teal-100 text-teal-800'
                            : log.location.gpsPermission === 'unavailable' || log.location.gpsPermission === 'timeout' || log.location.gpsPermission === 'denied'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-700',
                        )
                      "
                    >
                      {{ formatGpsStatusVi(log.location.gpsPermission) }}
                    </span>
                  </template>
                </span>
                <p
                  v-if="log.location?.gpsError"
                  class="mt-0.5 text-[10px] font-medium text-amber-700"
                >
                  Lý do GPS: {{ log.location.gpsError }}
                </p>
              </div>
              <div v-if="log.userAgent" class="break-all font-mono text-muted-foreground sm:col-span-2">
                User-Agent: {{ log.userAgent }}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
    </div>
  </div>
</template>
