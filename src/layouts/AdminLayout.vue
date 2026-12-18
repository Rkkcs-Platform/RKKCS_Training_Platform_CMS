<script setup lang="ts">
import {
  Activity,
  BarChart3,
  FolderTree,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Package,
  Settings,
  ShoppingBag,
  Store,
  Ticket,
  Users,
  X,
} from 'lucide-vue-next'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { APP_LABELS } from '@/common/constants/messages'
import { showLogoutSuccess } from '@/common'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import logoUrl from '@/assets/logo.png'

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()
const mobileMenuOpen = ref(false)

const tabs = [
  { label: APP_LABELS.nav.dashboard, name: 'dashboard', icon: LayoutDashboard },
  { label: APP_LABELS.nav.todayCodes, name: 'today-codes', icon: Ticket },
  { label: APP_LABELS.nav.orders, name: 'orders', icon: ShoppingBag },
  { label: APP_LABELS.nav.products, name: 'products', icon: Package },
  { label: APP_LABELS.nav.categories, name: 'categories', icon: FolderTree },
  { label: APP_LABELS.nav.news, name: 'news', icon: Newspaper },
  { label: APP_LABELS.nav.reports, name: 'reports', icon: BarChart3 },
  { label: APP_LABELS.nav.txnCodes, name: 'transaction-codes', icon: KeyRound },
  { label: APP_LABELS.nav.userHistory, name: 'user-history', icon: History },
  { label: APP_LABELS.nav.userSessions, name: 'user-sessions', icon: Activity },
  { label: APP_LABELS.nav.users, name: 'users', icon: Users },
  { label: APP_LABELS.nav.shops, name: 'shops', icon: Store },
  { label: APP_LABELS.nav.setting, name: 'setting', icon: Settings },
]

const currentTabLabel = computed(() => {
  const found = tabs.find((t) => t.name === route.name)
  return found?.label ?? APP_LABELS.adminPanel
})

watch(
  () => route.fullPath,
  () => {
    mobileMenuOpen.value = false
  },
)

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    mobileMenuOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

async function handleLogout() {
  mobileMenuOpen.value = false
  await authStore.logout()
  showLogoutSuccess()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="min-h-svh bg-muted/20">
    <!-- Compact Sticky Header -->
    <header class="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div class="mx-auto flex w-full max-w-5xl items-center justify-between gap-2.5 px-3 py-2.5 sm:px-6 sm:py-3">
        <div class="flex min-w-0 items-center gap-2.5">
          <!-- Mobile drawer trigger -->
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            class="shrink-0 md:hidden"
            aria-label="Mở menu quản trị"
            @click="mobileMenuOpen = true"
          >
            <Menu class="size-4" />
          </Button>

          <img
            :src="logoUrl"
            alt="RKK CSJ"
            class="h-6 w-auto max-w-[100px] shrink-0 object-contain sm:h-8 sm:max-w-[140px]"
          />

          <div class="min-w-0">
            <!-- Mobile: show current active tab title cleanly -->
            <div class="flex items-center gap-1.5 md:hidden">
              <span class="truncate text-sm font-semibold text-foreground">
                {{ currentTabLabel }}
              </span>
            </div>

            <!-- Desktop: show Admin Panel + user name -->
            <div class="hidden md:block">
              <p class="text-[11px] font-medium uppercase tracking-[0.2em] text-primary">
                {{ APP_LABELS.adminPanel }}
              </p>
              <p class="truncate text-sm font-semibold">
                {{ authStore.user?.name }}
              </p>
            </div>
          </div>
        </div>

        <Button variant="outline" size="sm" class="h-8 px-2.5 sm:h-9 sm:px-3" @click="handleLogout">
          <LogOut class="size-4" />
          <span class="hidden sm:inline">Đăng xuất</span>
        </Button>
      </div>

      <!-- Desktop Navigation Bar (hidden on smartphone to preserve screen height) -->
      <nav class="mx-auto hidden w-full max-w-5xl flex-wrap gap-1.5 px-4 pb-3 md:flex sm:px-6">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          :class="
            cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition lg:text-sm',
              route.name === tab.name
                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                : 'border-border bg-background text-foreground hover:bg-muted',
            )
          "
        >
          <component :is="tab.icon" class="size-3.5 shrink-0" />
          <span>{{ tab.label }}</span>
        </RouterLink>
      </nav>
    </header>

    <!-- Mobile Slide-Over Sidebar Drawer -->
    <Teleport to="body">
      <div
        v-if="mobileMenuOpen"
        class="fixed inset-0 z-50 md:hidden"
        role="dialog"
        aria-modal="true"
      >
        <div
          class="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
          @click="mobileMenuOpen = false"
        />

        <aside class="fixed inset-y-0 left-0 z-10 flex w-72 max-w-[82vw] flex-col border-r bg-background shadow-2xl">
          <div class="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div class="flex min-w-0 items-center gap-2.5">
              <img
                :src="logoUrl"
                alt="RKK CSJ"
                class="h-6 w-auto max-w-[96px] shrink-0 object-contain"
              />
              <div class="min-w-0">
                <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
                  {{ APP_LABELS.adminPanel }}
                </p>
                <p class="truncate text-xs font-semibold text-foreground">
                  {{ authStore.user?.name }}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Đóng menu"
              @click="mobileMenuOpen = false"
            >
              <X class="size-4" />
            </Button>
          </div>

          <nav class="flex-1 space-y-1 overflow-y-auto p-3">
            <RouterLink
              v-for="tab in tabs"
              :key="tab.name"
              :to="{ name: tab.name }"
              :class="
                cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  route.name === tab.name
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-foreground hover:bg-muted',
                )
              "
              @click="mobileMenuOpen = false"
            >
              <component :is="tab.icon" class="size-4 shrink-0" />
              <span class="truncate">{{ tab.label }}</span>
            </RouterLink>
          </nav>

          <div class="border-t p-3">
            <Button
              type="button"
              variant="outline"
              class="h-10 w-full justify-start gap-2 rounded-xl text-sm"
              @click="handleLogout"
            >
              <LogOut class="size-4 text-rose-600" />
              <span>Đăng xuất tài khoản</span>
            </Button>
          </div>
        </aside>
      </div>
    </Teleport>

    <main class="mx-auto w-full max-w-5xl px-3 py-3.5 sm:px-6 sm:py-7">
      <RouterView />
    </main>
  </div>
</template>
