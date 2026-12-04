import { computed, onBeforeUnmount, onMounted } from "vue";

/**
 * Whether the browser has a connection (spec 038). The server render and the first client render
 * assume online, so hydration never mismatches; the real value is read once mounted and then
 * follows the `online` / `offline` events.
 */
export function useOnlineStatus() {
  const online = useState("online-status", () => true);

  function update(): void {
    online.value = navigator.onLine;
  }

  onMounted(() => {
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  });

  return { online, offline: computed(() => !online.value) };
}
