import { useToast } from "@nuxt/ui/composables";

export interface ShareInput {
  title: string;
  /** Defaults to the public origin plus the current path and query string. */
  url?: string;
}

export type ShareOutcome = "shared" | "cancelled" | "copied" | "failed";

/**
 * Share the current page (spec 037): the device's native share sheet when there is one, otherwise
 * copy the address and say so. Dismissing the share sheet is not an error. Only reads the route.
 */
export function useSharePage() {
  const { t } = useI18n();
  const toast = useToast();
  const route = useRoute();
  const appUrl =
    (useRuntimeConfig().public.appUrl as string | undefined) || useRequestURL().origin;

  function currentUrl(): string {
    return `${appUrl.replace(/\/+$/, "")}${route.fullPath}`;
  }

  async function share({ title, url }: ShareInput): Promise<ShareOutcome> {
    const target = url ?? currentUrl();
    const data = { title, url: target };

    if (
      typeof navigator.share === "function" &&
      (typeof navigator.canShare !== "function" || navigator.canShare(data))
    ) {
      try {
        await navigator.share(data);
        return "shared";
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
        // Any other failure of the share sheet: fall back to copying the address.
      }
    }

    try {
      await navigator.clipboard.writeText(target);
      toast.add({ title: t("share.enlaceCopiado"), color: "success" });
      return "copied";
    } catch {
      toast.add({ title: t("share.noSePudoCompartir"), color: "error" });
      return "failed";
    }
  }

  return { share };
}
