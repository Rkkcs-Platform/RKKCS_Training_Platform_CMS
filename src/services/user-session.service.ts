import { api } from './api'

export interface SessionUserInfo {
  id: string
  username: string
  name: string
  email: string
  staffCode: string
}

export interface BrowserMetadata {
  fullBrowser?: string
  os?: string
  screen?: string
  viewport?: string
  dpr?: number
  platform?: string
  touchPoints?: number
  language?: string
  timezone?: string
  network?: string
  emulationSuspected?: boolean
}

export type GpsPermissionStatus =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'disabled'
  | 'unavailable'
  | 'timeout'

export interface RequestLocationInfo {
  source: 'gps' | 'ip'
  label: string
  isp?: string
  lat?: number
  lng?: number
  accuracy?: number
  gpsPermission?: GpsPermissionStatus
  gpsError?: string
}

export interface SessionLocationBadge {
  source: 'gps' | 'ip'
  label: string
}

export interface DailyUserSessionSummary {
  date: string
  userId: string
  user: SessionUserInfo
  firstActivityAt: string
  lastActivityAt: string
  totalRequests: number
  codeSubmitCount: number
  devices: string[]
  browsers: string[]
  osList?: string[]
  locations?: string[]
  locationBadges?: SessionLocationBadge[]
  hasGps?: boolean
  emulationSuspected?: boolean
  routes: string[]
}

export interface UserSessionTimelineItem {
  id: string
  sessionId?: string
  method: string
  endpoint: string
  clientRoute: string
  actionLabel: string
  detail?: string
  statusCode: number
  durationMs: number
  device: string
  browser: string
  os?: string
  browserInfo?: BrowserMetadata
  location?: RequestLocationInfo
  ip?: string
  userAgent?: string
  createdAt: string
}

export interface UserDayTimelineResponse {
  date: string
  user: SessionUserInfo
  total: number
  items: UserSessionTimelineItem[]
}

export async function fetchDailyUserSessions(params: {
  date?: string
  search?: string
  page?: number
  limit?: number
}) {
  const cleanParams: Record<string, unknown> = {}
  if (params.date) cleanParams.date = params.date
  if (params.search?.trim()) cleanParams.search = params.search.trim()
  if (params.page) cleanParams.page = params.page
  if (params.limit) cleanParams.limit = params.limit

  const { data } = await api.get<{
    items: DailyUserSessionSummary[]
    meta: { page: number; limit: number; total: number; totalPages: number }
  }>('/admin/user-sessions', { params: cleanParams })
  return data
}

export async function fetchUserDayTimeline(
  userId: string,
  params: {
    date: string
    category?: 'all' | 'navigate' | 'action' | 'query'
  },
) {
  const { data } = await api.get<UserDayTimelineResponse>(
    `/admin/user-sessions/${userId}/timeline`,
    { params },
  )
  return data
}
