import { computed } from "vue";
import { useAuthStore } from "~/stores/auth";
import { usePublicSettings } from "~/composables/usePublicSettings";

/**
 * Whether the visitor may see the full statistics section: signed-in users
 * always, anonymous visitors while the "Hacer públicas las estadísticas" flag is on.
 *
 * The single place the screens ask (sub-navigation, overview header, filters,
 * main-nav link). It only decides what the screen shows: the API enforces the
 * real flag on the data (docs/guides/FEATURE_FLAGS.md).
 */
export function useStatisticsAccess() {
  const authStore = useAuthStore();
  const { statisticsPublic } = usePublicSettings();
  const canViewFullStatistics = computed(
    () => authStore.isAuthenticated || statisticsPublic.value,
  );
  return { canViewFullStatistics };
}
