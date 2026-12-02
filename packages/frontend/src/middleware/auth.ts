import { navigateTo } from "nuxt/app";
import { useAuthStore } from "../stores/auth";
import { useRuntime } from "~/composables/useRuntime";
import { usePublicSettings } from "~/composables/usePublicSettings";
import type { AppSettingKey } from "@ministrosfc/shared";

/**
 * Nuxt route middleware — reads policy from per-page definePageMeta.
 *
 * Page meta options:
 *   requiresAuth: true          — any authenticated user
 *   publicWhenFlag: <AppSettingKey> — with requiresAuth: the page is public while that
 *                                 feature flag is on, and needs sign-in while it is off
 *                                 (docs/guides/FEATURE_FLAGS.md)
 *   requiresRole: "editor"      — ADMIN or EDITOR role
 *   requiresRole: "admin"       — ADMIN only
 *   authPage: true              — login/register pages (redirect away if already authed)
 *   onboardingPage: true        — onboarding page (skips the needsOnboarding redirect)
 *   skipOnboardingCheck: true   — skip the incomplete-onboarding redirect (e.g. /profile/player)
 */
export default defineNuxtRouteMiddleware((to) => {
  // Skip during SSR — auth state lives in sessionStorage, unavailable server-side.
  // auth-init.client.ts restores it before this re-runs on the client after hydration.
  if (useRuntime().isServer) return;

  const authStore = useAuthStore();
  authStore.loadFromStorage();

  const meta = to.meta as {
    requiresAuth?: boolean;
    /** Feature flag that makes a `requiresAuth` page public while it is on (spec 028). */
    publicWhenFlag?: AppSettingKey;
    /** @TODO is it possible to use UserRole enum for this? */
    requiresRole?: "editor" | "admin";
    authPage?: boolean;
    onboardingPage?: boolean;
    skipOnboardingCheck?: boolean;
  };

  // Auth pages (login/register) — redirect away if already authenticated
  if (meta.authPage) {
    if (authStore.isAuthenticated) {
      return navigateTo(authStore.isEditor ? "/admin/dashboard" : "/");
    }
    return;
  }

  // No auth requirement — allow through
  if (!meta.requiresAuth) return;

  const loginRedirect = () =>
    navigateTo(`/login?redirect=${encodeURIComponent(to.fullPath)}`);

  // Anonymous visitor on a page that is public while a feature flag is on: wait for
  // the flag (the settings composable is awaitable and never rejects; a failed read
  // falls back to the registry default). The API still enforces the real flag.
  // Must be called before any await so the Nuxt context is available.
  if (meta.publicWhenFlag && !authStore.isAuthenticated) {
    const flag = meta.publicWhenFlag;
    return (async () => {
      // `usePublicSettings()` runs synchronously (before the first await), so the Nuxt context is available
      const settings = await usePublicSettings();
      return settings.isFeatureEnabled(flag) ? undefined : loginRedirect();
    })();
  }

  // Unauthenticated — redirect to login with return path
  if (!authStore.isAuthenticated) {
    return loginRedirect();
  }

  // Authenticated: redirect to onboarding if profile is incomplete
  // (skip on the onboarding page itself and on pages that explicitly opt out)
  if (
    authStore.needsOnboarding &&
    !meta.onboardingPage &&
    !meta.skipOnboardingCheck
  ) {
    return navigateTo(
      `/auth/onboarding?redirect=${encodeURIComponent(to.fullPath)}`,
    );
  }

  // Role check
  if (meta.requiresRole === "admin" && !authStore.isAdmin) {
    return navigateTo("/");
  }
  if (meta.requiresRole === "editor" && !authStore.isEditor) {
    return navigateTo("/");
  }
});
