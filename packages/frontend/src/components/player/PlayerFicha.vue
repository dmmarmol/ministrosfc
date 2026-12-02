<script setup lang="ts">
import { computed, ref, resolveComponent, watch } from "vue";
import { PositionDisplayName, type Position } from "@ministrosfc/shared";
import PositionLabel from "~/components/ui/Position/Label.vue";
import { playerNameValue } from "~/utils/playerName";

const { t } = useI18n();

/**
 * Player ficha (spec 023). Real data only: photo, dorsal, name, position and
 * career stats. No ratings, flags or abilities. Room for them later: the stat
 * strip takes any number of cells.
 */
interface FichaPlayer {
  id: string;
  firstName: string;
  lastName: string;
  nickname?: string | null;
  /** Default position. */
  position?: Position | string | null;
  /** Latest played position; shown instead of the default when present. */
  currentPosition?: Position | string | null;
  jerseyNumber?: number | null;
  photoUrl?: string | null;
}
interface FichaStats {
  gamesPlayed: number;
  goals: number;
  assists: number;
}

const props = withDefaults(
  defineProps<{
    player: FichaPlayer;
    stats?: FichaStats | null;
    size?: "grid" | "large";
    asLink?: boolean;
    showStats?: boolean;
    /** Optional status tag (e.g. Activo / Inactivo) shown with the position. */
    statusLabel?: string | null;
  }>(),
  { stats: null, size: "grid", asLink: true, showStats: true, statusLabel: null },
);

const NuxtLink = resolveComponent("NuxtLink");
const root = computed(() => (props.asLink ? NuxtLink : "div"));

// Seeded data uses a generic "dummy-user" avatar, sometimes wrapped in a
// search-proxy URL whose path carries the base64 of the real target.
const PLACEHOLDER = /dummy[-_]?user|placeholder|default[-_]avatar/i;
function isPlaceholder(url: string): boolean {
  if (PLACEHOLDER.test(url)) return true;
  try {
    const segs = new URL(url).pathname.split("/").filter(Boolean);
    const lastOpt = segs.reduce((n, s, i) => (s.includes(":") ? i : n), -1);
    const b64 = segs
      .slice(lastOpt + 1)
      .join("")
      .split(".")[0]!
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    return PLACEHOLDER.test(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
  } catch {
    return false;
  }
}
const photoFailed = ref(false);
watch(
  () => props.player.photoUrl,
  () => (photoFailed.value = false),
);
const photo = computed(() => {
  const u = props.player.photoUrl;
  return u && !photoFailed.value && !isPlaceholder(u) ? u : null;
});

const dorsal = computed(() =>
  props.player.jerseyNumber ? String(props.player.jerseyNumber) : null,
);
// Without a last name the first name takes its place and the nickname is the
// only extra, next to the position. A "-" counts as no value.
const names = computed(() => {
  const firstName = playerNameValue(props.player.firstName);
  const lastName = playerNameValue(props.player.lastName);
  const nickname = playerNameValue(props.player.nickname);
  return lastName
    ? { title: lastName, subtitle: firstName, nickname, fullName: `${firstName} ${lastName}`.trim() }
    : { title: firstName, subtitle: "", nickname, fullName: firstName };
});
const initials = computed(
  () =>
    [props.player.firstName, props.player.lastName]
      .map((n) => n?.match(/\p{L}/u)?.[0])
      .filter(Boolean)
      .join("")
      .toUpperCase() || "?",
);

const shownPosition = computed(
  () => props.player.currentPosition ?? props.player.position ?? null,
);
const positionName = computed(() =>
  shownPosition.value
    ? ((PositionDisplayName as Record<string, string>)[shownPosition.value] ??
      String(shownPosition.value))
    : null,
);
const label = computed(() =>
  [
    names.value.fullName,
    positionName.value,
    dorsal.value ? `camiseta ${dorsal.value}` : null,
  ]
    .filter(Boolean)
    .join(", "),
);
const cells = computed(() => [
  { key: "PJ", name: t("common.partidosJugados"), value: props.stats?.gamesPlayed },
  { key: "G", name: t("common.goles"), value: props.stats?.goals },
  { key: "A", name: t("common.asistencias"), value: props.stats?.assists },
]);
const large = computed(() => props.size === "large");
const split = computed(() => large.value && !!photo.value && !!dorsal.value);
</script>

<template>
  <component
    :is="root"
    v-bind="asLink ? { to: `/players/${player.id}` } : {}"
    :aria-label="asLink ? label : undefined"
    class="ficha group flex h-full w-full flex-col border-[3px] border-[var(--sheet-ink)] bg-[var(--sheet-paper)] no-underline"
  >
    <!-- Large + photo + dorsal: split picture, photo and the number plate side by side -->
    <div
      v-if="split"
      class="flex aspect-[4/3] border-b-[3px] border-[var(--sheet-ink)]"
    >
      <img
        :src="photo!"
        :alt="names.fullName"
        class="min-w-0 grow basis-0 object-cover grayscale contrast-110 transition-[filter] duration-300 group-hover:grayscale-0"
        @error="photoFailed = true"
      />
      <div
        class="sheet-display sheet-num relative grid w-[36%] shrink-0 place-items-center border-l-[3px] border-[var(--sheet-ink)] bg-[var(--sheet-ink)] text-[5.5rem] leading-none text-[var(--sheet-paper)]"
      >
        <span
          class="absolute left-2 top-1.5 font-[var(--sheet-type)] text-xs font-bold tracking-[0.12em] text-[var(--sheet-blue-on-ink)]"
          aria-hidden="true"
          >Nº</span
        >
        <span :aria-label="`Camiseta ${dorsal}`">{{ dorsal }}</span>
      </div>
    </div>
    <div
      v-else
      class="relative overflow-hidden border-b-[3px] border-[var(--sheet-ink)]"
      :class="large ? 'aspect-[4/3]' : 'aspect-[4/3.2]'"
    >
      <img
        v-if="photo"
        :src="photo"
        :alt="asLink ? '' : names.fullName"
        loading="lazy"
        class="size-full object-cover grayscale contrast-110 transition-[filter] duration-300 group-hover:grayscale-0 group-focus-visible:grayscale-0"
        @error="photoFailed = true"
      />
      <!-- No photo, with dorsal: ink plate with the number in paper -->
      <div
        v-else-if="dorsal"
        class="sheet-display sheet-num relative grid size-full place-items-center bg-[var(--sheet-ink)] text-[var(--sheet-paper)]"
        :class="large ? 'text-[8rem]' : 'text-[4.5rem]'"
        aria-hidden="true"
      >
        <span
          class="absolute left-2 top-1.5 font-[var(--sheet-type)] text-xs font-bold tracking-[0.12em] text-[var(--sheet-blue-on-ink)]"
          >Nº</span
        >
        {{ dorsal }}
      </div>
      <!-- No photo, no dorsal: outlined initials, clearly not a number -->
      <div
        v-else
        class="grid size-full place-items-center bg-[var(--sheet-paper)] p-2"
        aria-hidden="true"
      >
        <span
          class="sheet-display grid size-full place-items-center border-2 border-dashed border-[var(--sheet-ink)] text-[var(--sheet-ink-soft)]"
          :class="large ? 'text-6xl' : 'text-4xl'"
          >{{ initials }}</span
        >
      </div>
      <!-- Grid + photo: the dorsal rides on a paper tab -->
      <span
        v-if="dorsal && photo"
        class="sheet-display sheet-num absolute left-0 top-0 border-b-[3px] border-r-[3px] border-[var(--sheet-ink)] bg-[var(--sheet-paper)] px-2.5 pt-1 leading-none text-[var(--sheet-blue)]"
        :class="large ? 'text-5xl' : 'text-3xl'"
        >{{ dorsal }}</span
      >
    </div>

    <div
      class="flex flex-1 flex-col px-2.5 pb-2.5 pt-2"
      :class="large && 'px-4 pb-4 pt-3'"
    >
      <p
        class="sheet-display break-words"
        :class="large ? 'text-4xl' : 'text-[1.625rem]'"
      >
        {{ names.title }}
      </p>
      <p
        v-if="names.subtitle"
        class="mt-0.5 break-words text-sm"
        :class="large && 'text-base'"
      >
        {{ names.subtitle }}
      </p>
      <p v-if="statusLabel" class="sheet-label mt-2">{{ statusLabel }}</p>
      <p
        v-if="shownPosition || names.nickname"
        class="mt-auto flex items-center justify-between gap-2 pt-2"
      >
        <PositionLabel v-if="shownPosition" :position="shownPosition" size="sm" />
        <span
          v-if="names.nickname"
          class="min-w-0 truncate text-sm font-bold text-[var(--sheet-ink-soft)]"
          >“{{ names.nickname }}”</span
        >
      </p>
    </div>

    <dl
      v-if="showStats"
      class="mt-auto grid grid-cols-3 border-t-[3px] border-[var(--sheet-ink)] text-center"
    >
      <div
        v-for="c in cells"
        :key="c.key"
        class="border-r border-[var(--sheet-ink)] py-1.5 last:border-r-0"
      >
        <dt class="text-[0.6875rem] font-bold" :title="c.name">
          <span aria-hidden="true">{{ c.key }}</span
          ><span class="sr-only">{{ c.name }}</span>
        </dt>
        <dd
          class="sheet-display sheet-num leading-none"
          :class="large ? 'text-4xl' : 'text-2xl'"
        >
          {{ c.value ?? "—" }}
        </dd>
      </div>
    </dl>
  </component>
</template>
