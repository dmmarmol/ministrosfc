<script setup lang="ts">
import { UserRole } from "@ministrosfc/shared";
import { useAuthStore } from "~/stores/auth";

const { t } = useI18n();
const authStore = useAuthStore();
const roleLabelMap: Record<UserRole, string> = {
  [UserRole.ADMIN]: "Administrador",
  [UserRole.DT]: "Director Técnico",
  [UserRole.EDITOR]: "Editor",
  [UserRole.PLAYER]: "Jugador",
};
const route = useRoute();
const router = useRouter();
const openSlideover = ref(true);
const roleLabel = computed(
  () => roleLabelMap[authStore.user?.role as UserRole] ?? "Sin rol",
);

const noPadding = computed(
  () => !!(route.meta as Record<string, unknown>).noPadding,
);

// const pageTitle = computed(() => {
//   return (route.meta.pageTitle as string) || "Dashboard";
// });
const handleLogout = () => {
  authStore.logout();
  router.push("/");
};
</script>

<template>
  <div class="sheet-world admin-sheet min-h-screen flex">
    <!-- Sidebar -->
    <USidebar
      v-model:open="openSlideover"
      collapsible="icon"
      :ui="{
        container: 'h-full',
        inner: 'bg-admin-ui-sidebar-bg text-white divide-transparent',
        body: 'py-0 w-64',
      }"
    >
      <template #default>
        <div class="p-4 pl-6 border-b border-white/10">
          <NuxtLink to="/admin/dashboard" class="flex items-center space-x-2">
            <span class="sheet-display text-2xl text-white">Ministros FC</span>
          </NuxtLink>
          <p class="text-xs text-gray-400 mt-1">Panel de administración</p>
        </div>
        <nav class="flex-1 flex flex-col p-4 space-y-2">
          <UButton to="/admin/dashboard" variant="solid" color="secondary" class="bg-white/10 text-white hover:bg-white/20"
            >Inicio</UButton
          >
          <UButton to="/admin/players" variant="solid" color="secondary" class="bg-white/10 text-white hover:bg-white/20"
            >Jugadores</UButton
          >
          <UButton to="/admin/games" variant="solid" color="secondary" class="bg-white/10 text-white hover:bg-white/20"
            >Partidos</UButton
          >
          <UButton to="/admin/playgrounds" variant="solid" color="secondary" class="bg-white/10 text-white hover:bg-white/20"
            >Canchas</UButton
          >
          <UButton to="/admin/teams" variant="solid" color="secondary" class="bg-white/10 text-white hover:bg-white/20"
            >Equipos</UButton
          >
          <UButton to="/admin/tournaments" variant="solid" color="secondary" class="bg-white/10 text-white hover:bg-white/20"
            >Torneos</UButton
          >
          <UButton to="/admin/users" variant="solid" color="secondary" class="bg-white/10 text-white hover:bg-white/20"
            >Usuarios</UButton
          >
          <UButton
            v-if="authStore.isAdmin"
            to="/admin/settings"
            variant="solid"
            color="secondary"
            class="bg-white/10 text-white hover:bg-white/20"
            >{{ t("adminSettings.nav") }}</UButton
          >
        </nav>
        <!-- User info + logout -->
        <div class="p-4 border-t border-white/10">
          <p
            v-if="authStore.user"
            class="text-sm text-gray-400 truncate mb-2 pl-2"
          >
            {{ authStore.user?.firstName }} {{ authStore.user?.lastName }}
          </p>
          <div class="flex flex-col space-y-2">
            <UButton
              to="/profile"
              variant="link"
              color="white"
              size="xs"
              icon="mdi:account"
              class="w-full"
            >
              Perfil
            </UButton>
            <UButton
              to="/"
              variant="link"
              color="white"
              icon="mdi:home"
              size="xs"
              class="w-full"
            >
              Volvé al sitio público
            </UButton>
            <hr class="text-gray-600" />
            <UButton
              variant="link"
              color="error"
              size="xs"
              icon="mdi:logout"
              class="w-full"
              @click="handleLogout"
            >
              Desconectarse
            </UButton>
          </div>
        </div>
      </template>
    </USidebar>

    <!-- Main content -->
    <div class="flex-1 flex flex-col overflow-hidden">
      <header
        class="sheet-paper px-4 sm:px-6 py-4 flex items-center justify-end gap-2 sm:gap-3"
      >
        <!-- <h1 class="text-lg font-semibold text-gray-800">{{ pageTitle }}</h1> -->
        <UiColorModeToggle class="sheet-toggle" />
        <div v-if="authStore.user" class="flex flex-col text-right min-w-0">
          <p class="text-sm text-gray-800 truncate">
            Bienvenido,
            <span
              >{{ authStore.user?.firstName }}
              {{ authStore.user?.lastName }}</span
            >
          </p>
          <p class="text-[12px] text-gray-500 capitalize">
            <strong>Rol:</strong> {{ roleLabel }}
          </p>
        </div>
      </header>
      <UiPageLoadingBar />
      <main class="flex-1 overflow-y-auto" :class="noPadding ? '' : 'p-6'">
        <slot />
      </main>
    </div>
  </div>
</template>
