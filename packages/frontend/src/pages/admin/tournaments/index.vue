<script setup lang="ts">
import { h, nextTick } from "vue";
import ConfirmationModal from "~/components/ui/ConfirmationModal.vue";
import type { ColumnDef } from "~/types/table";
import { CompetitionType, type Tournament } from "@ministrosfc/shared";
import { formatDateRange } from "~/utils/stats";
import {
  cellActions,
  cellLink,
  cellName,
  getSortedIcon,
  sortableHeader,
} from "~/components/ui/Table/table-utils";
import TournamentCompetitionType from "~/components/ui/TournamentCompetitionType.vue";
import { useTournaments } from "~/composables/useTournaments";
import { useUrlSort } from "~/composables/useUrlSort";

definePageMeta({
  layout: "admin",
  middleware: "auth",
  requiresAuth: true,
  requiresRole: "editor",
  pageTitle: "Torneos",
});
useHead({ title: "Torneos – Administración" });

type TournamentRow = Pick<
  Tournament,
  "id" | "name" | "startDate" | "endDate" | "competitionType"
>;

const { tournaments, fetchTournaments, deleteTournament } = useTournaments();
const tournamentToDelete = ref<TournamentRow | null>(null);
const deleteModalOpen = ref(false);
const deleteInvoker = ref<HTMLElement | null>(null);

watch(deleteModalOpen, (isOpen) => {
  if (!isOpen && deleteInvoker.value) {
    nextTick(() => deleteInvoker.value?.focus());
  }
});

onMounted(async () => {
  await fetchTournaments();
});

/**
 * Delete Tournament
 */
function askDeleteTournament(tournamentRow: TournamentRow, event: Event) {
  tournamentToDelete.value = tournamentRow;
  deleteInvoker.value = event.currentTarget as HTMLElement;
  deleteModalOpen.value = true;
}

function getDeleteTournamentDescription(
  tournamentRow: TournamentRow | null,
): string {
  if (!tournamentRow) return "";
  return `¿Eliminar "${tournamentRow.name}"?`;
}

async function confirmDeleteTournament() {
  if (!tournamentToDelete.value) return;
  await deleteTournament(tournamentToDelete.value.id);

  deleteModalOpen.value = false;
  tournamentToDelete.value = null;
  await fetchTournaments();
}

const columns: ColumnDef<TournamentRow>[] = [
  {
    accessorKey: "id",
  },
  {
    accessorKey: "name",
    header: sortableHeader("Nombre"),
    title: "Nombre del torneo",
    sortable: true,
    cell: ({ row }) => {
      const tournamentId: string = row.getValue("id");
      const value: string = `${row.getValue("name")}`;
      return cellLink(
        value,
        `/admin/tournaments/${tournamentId}?returnUrl=${encodeURIComponent("/admin/tournaments")}`,
      );
    },
  },
  {
    accessorKey: "startDate",
    header: sortableHeader("Fecha"),
    title: "Duración del torneo",
    sortable: true,
    cell: ({ row }) => {
      const startDate: string = row.getValue("startDate");
      const endDate: string = row.getValue("endDate");
      const value = formatDateRange(startDate, endDate);
      return cellName(value);
    },
  },
  {
    accessorKey: "endDate",
  },
  {
    accessorKey: "competitionType",
    header: sortableHeader("Tipo de competición"),
    title: "Tipo de competición del torneo",
    sortable: true,
    cell: ({ row }) => {
      const value: CompetitionType = row.getValue("competitionType");
      return h(TournamentCompetitionType, { type: value });
    },
  },
  {
    id: "actions",
    header: "Acciones",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
    cell: ({ row }) => {
      const tournamentId: string = row.getValue("id");
      return cellActions({
        items: [
          {
            type: "label",
            label: "Acciones",
          },
          {
            label: "Editar torneo",
            onClick: (_event: Event) =>
              navigateTo(
                `/admin/tournaments/${tournamentId}?returnUrl=${encodeURIComponent("/admin/tournaments")}`,
              ),
          },
          {
            label: "Borrar torneo",
            onClick: (event: Event) => askDeleteTournament(row.original, event),
          },
        ],
      });
    },
  },
];

const columnVisibility = ref<Partial<Record<keyof TournamentRow, boolean>>>({
  id: false,
  endDate: false,
});

// The column sort lives in the URL (spec 024): ?sort=name&order=asc
const columnSorting = useUrlSort<keyof TournamentRow & string>(
  ["name", "startDate", "competitionType"],
  { id: "startDate", desc: true },
);

const tableRows = computed((): TournamentRow[] => {
  return tournaments.value.map((t) => ({
    id: t.id,
    name: t.name,
    startDate: t.startDate,
    endDate: t.endDate,
    competitionType: t.competitionType,
  }));
});
</script>

<template>
  <div>
    <ConfirmationModal
      :open="deleteModalOpen"
      title="Eliminar torneo"
      :description="getDeleteTournamentDescription(tournamentToDelete)"
      confirm-text="Eliminar"
      cancel-text="Cancelar"
      :on-confirm="confirmDeleteTournament"
      :on-cancel="
        () => {
          deleteModalOpen = false;
          tournamentToDelete = null;
        }
      "
      @update:open="(value) => (deleteModalOpen = value)"
    />

    <div class="flex items-center justify-between mb-6">
      <h2 class="text-base font-semibold text-gray-700">Torneos</h2>
      <UButton
        color="primary"
        variant="solid"
        size="md"
        class="font-semibold"
        icon="mdi:trophy"
        :to="`/admin/tournaments/create?returnUrl=${encodeURIComponent('/admin/tournaments')}`"
      >
        Nuevo torneo
      </UButton>
    </div>

    <!-- UTable -->
    <UTable
      :columns="columns"
      :data="tableRows"
      :column-visibility="columnVisibility"
      v-model:sorting="columnSorting"
    />
  </div>
</template>
