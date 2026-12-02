import { ref } from "vue";
import type {
  AppSettingDTO,
  AppSettingKey,
  UpdateAppSettingResponse,
} from "@ministrosfc/shared";

/**
 * Admin settings (specs 025, 028): list and save through `/api/v1/settings`. Values are integers or booleans (feature flags). A save
 * refetches the list before resolving, so the page only ever shows values the
 * server has stored.
 */
export function useAppSettings() {
  const { $api } = useNuxtApp();
  const settings = ref<AppSettingDTO[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  function messageOf(cause: unknown): string {
    return cause instanceof Error ? cause.message : String(cause);
  }

  async function load(): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      const response = await $api<{ data: AppSettingDTO[] }>("/api/v1/settings");
      settings.value = response.data;
    } catch (cause) {
      error.value = messageOf(cause);
      throw cause;
    } finally {
      loading.value = false;
    }
  }

  async function save(
    key: AppSettingKey,
    value: number | boolean,
  ): Promise<UpdateAppSettingResponse> {
    error.value = null;
    let result: UpdateAppSettingResponse;
    try {
      result = await $api<UpdateAppSettingResponse>(
        `/api/v1/settings/${key}`,
        { method: "PATCH", body: { value } },
      );
    } catch (cause) {
      error.value = messageOf(cause);
      throw cause;
    }
    await load();
    return result;
  }

  return { settings, loading, error, load, save };
}
