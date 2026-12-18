<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  getErrorMessage,
  showError,
  showSettingUpdateFailed,
  showSettingUpdateSuccess,
} from '@/common'
import {
  getSettingChallenge,
  updateSettingChallenge,
  getMaintenanceStatus,
  setMaintenanceMode,
  setLanguage,
  setLocationTracking,
} from '@/services/setting.service'
import { ChallengeGenerationSettings, defaultSetting } from '@/types/setting'

const setting = ref<ChallengeGenerationSettings>({ ...defaultSetting })
const isSaving = ref(false)
const isLoading = ref(false)
const maintenanceEnabled = ref(false)
const maintenanceUntil = ref<string | null>(null)
const maintenanceUntilDate = ref('')
const maintenanceUntilTime = ref('')
const isTogglingMaintenance = ref(false)

const selectedLanguage = ref<'vi' | 'en' | 'ja'>('vi')
const isUpdatingLanguage = ref(false)
const locationTrackingEnabled = ref(false)
const isTogglingLocation = ref(false)

const maintenanceUntilLabel = computed(() => {
  if (!maintenanceUntil.value) return null
  const date = new Date(maintenanceUntil.value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
})

function defaultUntilDate() {
  const next = new Date()
  next.setMinutes(0, 0, 0)
  next.setHours(next.getHours() + 1)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
}

function defaultUntilTime() {
  const next = new Date()
  next.setMinutes(0, 0, 0)
  next.setHours(next.getHours() + 1)
  return `${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`
}

function dateFromIso(iso: string | null) {
  if (!iso) return defaultUntilDate()
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return defaultUntilDate()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function timeFromIso(iso: string | null) {
  if (!iso) return defaultUntilTime()
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return defaultUntilTime()
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const handleUpdateSetting = async () => {
  isSaving.value = true
  try {
    setting.value = await updateSettingChallenge({
      codeCount: Number(setting.value.codeCount),
      codeLength: Number(setting.value.codeLength),
      isAutoRandomCodeCount: setting.value.isAutoRandomCodeCount,
      generateTime: setting.value.generateTime ?? '03:00',
      supplementEnabled: Boolean(setting.value.supplementEnabled),
      supplementCodeCount: Number(setting.value.supplementCodeCount ?? 10),
      supplementGenerateTime: setting.value.supplementGenerateTime ?? '14:00',
      supplementIsAutoRandomCodeCount: Boolean(
        setting.value.supplementIsAutoRandomCodeCount,
      ),
    })
    showSettingUpdateSuccess()
  } catch (error) {
    showSettingUpdateFailed(getErrorMessage(error))
  } finally {
    isSaving.value = false
  }
}

const applyMaintenanceResult = (result: {
  maintenance: boolean
  until: string | null
}) => {
  maintenanceEnabled.value = result.maintenance
  maintenanceUntil.value = result.until
  maintenanceUntilDate.value = dateFromIso(result.until)
  maintenanceUntilTime.value = timeFromIso(result.until)
}

const handleToggleMaintenance = async (checked: boolean) => {
  if (checked && (!maintenanceUntilDate.value || !maintenanceUntilTime.value)) {
    showError('Chọn ngày và giờ mở lại hệ thống trước khi bật')
    return
  }

  isTogglingMaintenance.value = true
  try {
    const result = await setMaintenanceMode(
      checked,
      checked ? maintenanceUntilTime.value : undefined,
      checked ? maintenanceUntilDate.value : undefined,
    )
    applyMaintenanceResult(result)
    showSettingUpdateSuccess()
  } catch (error) {
    showSettingUpdateFailed(getErrorMessage(error))
  } finally {
    isTogglingMaintenance.value = false
  }
}

const handleUpdateMaintenanceUntil = async () => {
  if (!maintenanceUntilDate.value || !maintenanceUntilTime.value) {
    showError('Chọn ngày và giờ mở lại hệ thống')
    return
  }

  isTogglingMaintenance.value = true
  try {
    const result = await setMaintenanceMode(
      true,
      maintenanceUntilTime.value,
      maintenanceUntilDate.value,
    )
    applyMaintenanceResult(result)
    showSettingUpdateSuccess()
  } catch (error) {
    showSettingUpdateFailed(getErrorMessage(error))
  } finally {
    isTogglingMaintenance.value = false
  }
}

const handleUpdateLanguage = async (lang: 'vi' | 'en' | 'ja') => {
  isUpdatingLanguage.value = true
  try {
    const result = await setLanguage(lang)
    selectedLanguage.value = result.language as 'vi' | 'en' | 'ja'
    showSettingUpdateSuccess()
  } catch (error) {
    showSettingUpdateFailed(getErrorMessage(error))
  } finally {
    isUpdatingLanguage.value = false
  }
}

const handleToggleLocationTracking = async (checked: boolean) => {
  isTogglingLocation.value = true
  try {
    const result = await setLocationTracking(checked)
    locationTrackingEnabled.value = Boolean(result.locationTrackingEnabled)
    showSettingUpdateSuccess()
  } catch (error) {
    showSettingUpdateFailed(getErrorMessage(error))
  } finally {
    isTogglingLocation.value = false
  }
}

onMounted(async () => {
  isLoading.value = true
  try {
    const [settingData, maintenanceData] = await Promise.all([
      getSettingChallenge(),
      getMaintenanceStatus(),
    ])
    setting.value = settingData
    applyMaintenanceResult(maintenanceData)
    selectedLanguage.value = (maintenanceData.language as 'vi' | 'en' | 'ja') || 'vi'
    locationTrackingEnabled.value = Boolean(maintenanceData.locationTrackingEnabled)
  } catch (error) {
    showSettingUpdateFailed(getErrorMessage(error))
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="space-y-5">
    <Card>
      <CardHeader>
        <CardTitle>Tạm dừng hệ thống</CardTitle>
        <CardDescription>
          Khi bật, trang USER báo hệ thống đang cập nhật đến ngày giờ bạn chọn. Đến thời điểm đó hệ thống tự mở lại.
        </CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <div class="flex items-center justify-between gap-4">
          <div>
            <p class="text-sm font-medium">
              {{ maintenanceEnabled ? 'Đang tạm dừng' : 'Hoạt động bình thường' }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground">
              <template v-if="maintenanceEnabled && maintenanceUntilLabel">
                Dự kiến hoạt động trở lại lúc {{ maintenanceUntilLabel }}
              </template>
              <template v-else-if="maintenanceEnabled">
                Người dùng đang thấy thông báo tạm dừng hệ thống
              </template>
              <template v-else>
                Hệ thống đang hoạt động bình thường
              </template>
            </p>
          </div>
          <Switch
            :model-value="maintenanceEnabled"
            :disabled="isTogglingMaintenance || isLoading"
            @update:model-value="handleToggleMaintenance"
          />
        </div>

        <div class="rounded-xl border bg-muted/30 p-4">
          <p class="text-sm font-medium">Mở lại lúc</p>
          <p class="mt-1 text-xs text-muted-foreground">
            Chọn ngày và giờ. Ví dụ 05/11 lúc 15:00 thì hệ thống tự mở lại đúng thời điểm đó.
          </p>
          <div class="mt-3 flex flex-wrap items-center gap-3">
            <Input
              id="maintenance-until-date"
              v-model="maintenanceUntilDate"
              type="date"
              class="h-11 w-44"
              :disabled="isTogglingMaintenance || isLoading"
            />
            <Input
              id="maintenance-until-time"
              v-model="maintenanceUntilTime"
              type="time"
              class="h-11 w-40"
              :disabled="isTogglingMaintenance || isLoading"
            />
            <Button
              v-if="maintenanceEnabled"
              type="button"
              variant="outline"
              class="h-11"
              :disabled="isTogglingMaintenance || isLoading || !maintenanceUntilDate || !maintenanceUntilTime"
              @click="handleUpdateMaintenanceUntil"
            >
              Cập nhật thời gian
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Checking vị trí người dùng (GPS)</CardTitle>
        <CardDescription>
          Mặc định hệ thống lấy vị trí âm thầm theo IP (Tỉnh/Thành + Nhà mạng) mà không hỏi quyền. Khi bật mục này, trình duyệt sẽ hỏi quyền GPS của user để lấy tọa độ chính xác.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div class="flex items-center justify-between gap-4">
          <div>
            <p class="text-sm font-medium">
              {{
                locationTrackingEnabled
                  ? 'Đang bật Checking vị trí chính xác (GPS + IP)'
                  : 'Đang tắt GPS (Chỉ định vị ngầm theo IP)'
              }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground">
              <template v-if="locationTrackingEnabled">
                Hiển thị hộp thoại "Xác thực ca vận hành" khi trình duyệt chưa cấp quyền vị trí. Nếu người dùng đã chọn Luôn cho phép, hệ thống tự lấy GPS ngầm mà không bật lại popup.
              </template>
              <template v-else>
                Người dùng không bị bật popup hỏi vị trí. Phiên làm việc vẫn ghi nhận Tỉnh/Thành và Nhà mạng qua IP.
              </template>
            </p>
          </div>
          <Switch
            :model-value="locationTrackingEnabled"
            :disabled="isTogglingLocation || isLoading"
            @update:model-value="handleToggleLocationTracking"
          />
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Ngôn ngữ mặc định của ứng dụng</CardTitle>
        <CardDescription>
          Thiết lập ngôn ngữ hiển thị mặc định cho ứng dụng USER.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div class="flex flex-wrap gap-4">
          <Button
            type="button"
            variant="outline"
            :class="[
              'flex items-center gap-2 h-11 px-6 border-slate-200/80 rounded-xl transition-all duration-200 shadow-sm hover:bg-slate-50 cursor-pointer',
              selectedLanguage === 'vi' ? 'border-sky-600 bg-sky-50 text-sky-700 font-semibold ring-2 ring-sky-100 hover:bg-sky-50' : ''
            ]"
            :disabled="isUpdatingLanguage || isLoading"
            @click="handleUpdateLanguage('vi')"
          >
            <span class="text-lg">🇻🇳</span>
            <span>Tiếng Việt (VN)</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            :class="[
              'flex items-center gap-2 h-11 px-6 border-slate-200/80 rounded-xl transition-all duration-200 shadow-sm hover:bg-slate-50 cursor-pointer',
              selectedLanguage === 'en' ? 'border-sky-600 bg-sky-50 text-sky-700 font-semibold ring-2 ring-sky-100 hover:bg-sky-50' : ''
            ]"
            :disabled="isUpdatingLanguage || isLoading"
            @click="handleUpdateLanguage('en')"
          >
            <span class="text-lg">🇺🇸</span>
            <span>English (EN)</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            :class="[
              'flex items-center gap-2 h-11 px-6 border-slate-200/80 rounded-xl transition-all duration-200 shadow-sm hover:bg-slate-50 cursor-pointer',
              selectedLanguage === 'ja' ? 'border-sky-600 bg-sky-50 text-sky-700 font-semibold ring-2 ring-sky-100 hover:bg-sky-50' : ''
            ]"
            :disabled="isUpdatingLanguage || isLoading"
            @click="handleUpdateLanguage('ja')"
          >
            <span class="text-lg">🇯🇵</span>
            <span>日本語 (JP)</span>
          </Button>
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Cài đặt sinh mã hàng ngày</CardTitle>
        <CardDescription>
          Áp dụng cho cron 03:00 và khi Generate batch (nếu không truyền override).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div v-if="isLoading" class="text-muted-foreground">Đang tải...</div>
        <form v-else class="mx-auto max-w-lg space-y-4" @submit.prevent="handleUpdateSetting">
          <div class="space-y-2">
            <label class="text-sm font-medium" for="codeCount">Số mã code / ngày</label>
            <Input
              id="codeCount"
              v-model.number="setting.codeCount"
              :disabled="setting.isAutoRandomCodeCount"
              type="number"
              class="h-11"
              placeholder="Số mã code render trong ngày"
            />
          </div>
          <div class="space-y-2">
            <label class="text-sm font-medium" for="codeLength">Độ dài code</label>
            <Input
              id="codeLength"
              v-model.number="setting.codeLength"
              type="number"
              class="h-11"
              placeholder="Độ dài code"
            />
          </div>
          <div class="flex items-center gap-3">
            <Checkbox
              id="auto-random-code-count"
              v-model="setting.isAutoRandomCodeCount"
            />
            <label class="text-sm font-medium" for="auto-random-code-count">
              Auto random số lượng mã (6–20), bỏ qua giá trị ở trên
            </label>
          </div>

          <div class="space-y-4 rounded-xl border bg-muted/20 p-4">
            <div class="flex items-center justify-between gap-4">
              <div>
                <p class="text-sm font-semibold">Tự động sinh mã bổ sung (Cron)</p>
                <p class="text-xs text-muted-foreground">
                  Tự động tạo đợt bổ sung hàng ngày (tránh trùng mã đợt sáng).
                </p>
              </div>
              <Switch
                :model-value="Boolean(setting.supplementEnabled)"
                @update:model-value="(val: boolean) => { setting.supplementEnabled = val }"
              />
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <div class="space-y-1.5">
                <label class="text-xs font-medium" for="supplementGenerateTime">Giờ chạy Cron bổ sung</label>
                <Input
                  id="supplementGenerateTime"
                  v-model="setting.supplementGenerateTime"
                  type="time"
                  class="h-10"
                />
              </div>
              <div class="space-y-1.5">
                <label class="text-xs font-medium" for="supplementCodeCount">Số mã bổ sung</label>
                <Input
                  id="supplementCodeCount"
                  v-model.number="setting.supplementCodeCount"
                  :disabled="Boolean(setting.supplementIsAutoRandomCodeCount)"
                  type="number"
                  min="1"
                  class="h-10"
                />
              </div>
            </div>

            <div class="flex items-center gap-3">
              <Checkbox
                id="supplement-auto-random"
                v-model="setting.supplementIsAutoRandomCodeCount"
              />
              <label class="text-xs font-medium" for="supplement-auto-random">
                Auto random số lượng mã bổ sung (6–20)
              </label>
            </div>
          </div>

          <Button type="submit" class="h-11 w-full sm:w-auto" :disabled="isSaving">
            {{ isSaving ? 'Đang lưu...' : 'Lưu cài đặt' }}
          </Button>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
