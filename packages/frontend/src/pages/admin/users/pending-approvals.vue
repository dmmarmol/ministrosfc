<script setup lang="ts">
import type {
  OrphanPlayerItem,
  PendingApprovalQueueItem,
} from "@ministrosfc/shared";
import PendingApprovalQueue from "~/components/pages/admin/users/PendingApprovalQueue.vue";
import UserMergePanel from "~/components/pages/admin/users/UserMergePanel.vue";
import { useGetOrphanPlayers } from "~/composables/admin/useGetOrphanPlayers";
import { useQueryParams } from "~/composables/useQueryParams";
import { useUrlFilter } from "~/composables/useUrlFilter";

const queryParams = useQueryParams();
const { $api } = useNuxtApp();
const { fetchPendingUserOrphanPlayers } = useGetOrphanPlayers();

definePageMeta({
  layout: "admin",
  middleware: "auth",
  requiresAuth: true,
  requiresRole: "editor",
  pageTitle: "Aprobaciones Pendientes",
});

const queue = ref<PendingApprovalQueueItem[]>([]);
const selected = ref<PendingApprovalQueueItem | null>(null);
const orphanPlayers = ref<OrphanPlayerItem[]>([]);

const loading = ref(false);
const actionLoading = ref(false);
const error = ref("");

// Filters live in the URL (spec 024); the control id is the param name.
// Changing the search goes back to page 1.
const search = useUrlFilter("search", { kind: "text", resetsPage: true });
const orphanSearch = useUrlFilter("orphanSearch", { kind: "text" });
const pageParam = useUrlFilter("page", {
  kind: "id",
  allowed: () => undefined,
  defaultValue: "1",
});
const limitParam = useUrlFilter("limit", {
  kind: "id",
  allowed: () => undefined,
  defaultValue: "20",
});
const page = computed(() => Number(pageParam.value) || 1);
const limit = computed(() => Number(limitParam.value) || 20);

async function fetchQueue() {
  loading.value = true;
  error.value = "";
  try {
    const params = new URLSearchParams();
    params.set("page", String(page.value));
    params.set("limit", String(limit.value));
    // Fetch from the URL value, not the typing draft
    const urlSearch = queryParams.get("search").trim();
    if (urlSearch) {
      params.set("search", urlSearch);
    }

    const response = await $api(
      `/api/v1/admin/users/pending-approvals?${params.toString()}`,
    );

    queue.value = response.data ?? [];
    if (
      selected.value &&
      !queue.value.find((row) => row.userId === selected.value?.userId)
    ) {
      selected.value = null;
      orphanPlayers.value = [];
    }
  } catch (e: any) {
    error.value =
      e?.data?.message ?? "No se pudo cargar la cola de aprobación.";
  } finally {
    loading.value = false;
  }
}

async function fetchOrphanPlayers(searchQuery = "") {
  if (!selected.value) return;

  const normalizedSearch = searchQuery.trim();
  orphanSearch.value = normalizedSearch;

  orphanPlayers.value = await fetchPendingUserOrphanPlayers(
    selected.value.userId,
    {
      page: 1,
      limit: 100,
      search: normalizedSearch,
    },
  );
}

function selectItem(item: PendingApprovalQueueItem) {
  selected.value = item;
  orphanPlayers.value = [];
  void fetchOrphanPlayers(orphanSearch.value);
}

async function approveWithoutMerge() {
  if (!selected.value) return;

  actionLoading.value = true;
  try {
    await $api(
      `/api/v1/admin/users/pending-approvals/${selected.value.userId}/approve`,
      {
        method: "POST",
        body: { expectedUpdatedAt: selected.value.updatedAt },
      },
    );
    selected.value = null;
    orphanPlayers.value = [];
    await fetchQueue();
  } finally {
    actionLoading.value = false;
  }
}

async function approveWithMerge(mergePlayerId: string) {
  if (!selected.value) return;

  actionLoading.value = true;
  try {
    await $api(
      `/api/v1/admin/users/pending-approvals/${selected.value.userId}/approve-merge`,
      {
        method: "POST",
        body: {
          mergePlayerId,
          expectedUpdatedAt: selected.value.updatedAt,
        },
      },
    );
    selected.value = null;
    orphanPlayers.value = [];
    await fetchQueue();
  } finally {
    actionLoading.value = false;
  }
}

async function deny(reason: string) {
  if (!selected.value) return;

  actionLoading.value = true;
  try {
    await $api(
      `/api/v1/admin/users/pending-approvals/${selected.value.userId}/deny`,
      {
        method: "POST",
        body: {
          reason,
          expectedUpdatedAt: selected.value.updatedAt,
        },
      },
    );
    selected.value = null;
    orphanPlayers.value = [];
    await fetchQueue();
  } finally {
    actionLoading.value = false;
  }
}

watch(
  [
    () => queryParams.get("search"),
    () => queryParams.get("page"),
    () => queryParams.get("limit"),
  ],
  () => void fetchQueue(),
);

await fetchQueue();
</script>

<template>
  <div class="@container space-y-4">
    <UiBackButton to="/admin/users" label="Volvé a usuarios" />
    <div class="flex flex-wrap items-end gap-3">
      <div class="flex-1 min-w-64">
        <label
          for="search"
          class="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500"
        >
          Buscar
        </label>
        <UInput
          id="search"
          v-model="search"
          type="text"
          size="lg"
          class="w-full"
          placeholder="Nombre, apellido o correo electrónico"
        />
      </div>
    </div>

    <p
      v-if="loading"
      role="status"
      class="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700"
    >
      <UiSpinner :size="16" />
      Cargando...
    </p>
    <p
      v-else-if="error"
      class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
    >
      {{ error }}
    </p>

    <div class="grid gap-4 grid-cols-1 @lg:grid-cols-2">
      <PendingApprovalQueue
        :rows="queue"
        :selected-user-id="selected?.userId ?? null"
        :loading="loading"
        @select="selectItem"
      />

      <UserMergePanel
        :selected="selected"
        :orphan-players="orphanPlayers"
        :action-loading="actionLoading"
        @approve="approveWithoutMerge"
        @approve-merge="approveWithMerge"
        @deny="deny"
        @search-orphans="fetchOrphanPlayers"
      />
    </div>
  </div>
</template>
