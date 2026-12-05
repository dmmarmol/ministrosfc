import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";

vi.mock("~/components/ui/ConfirmationModal.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "ConfirmationModal",
      props: {
        open: Boolean,
        title: String,
        description: String,
        confirmText: String,
        cancelText: String,
        onConfirm: Function,
        onCancel: Function,
      },
      emits: ["update:open"],
      setup(props, { emit }) {
        return () =>
          h("div", { "data-open": String(props.open) }, [
            h("h3", props.title),
            h("p", props.description),
            h("button", { "data-testid": "confirm", onClick: () => props.onConfirm?.() }, props.confirmText),
            h("button", { "data-testid": "cancel", onClick: () => { props.onCancel?.(); emit("update:open", false); } }, props.cancelText),
            h("button", { "data-testid": "dismiss", onClick: () => emit("update:open", false) }, "x"),
          ]);
      },
    }),
  };
});

import UnsavedChangesModal from "../UnsavedChangesModal.vue";

const makeGuard = () => ({
  open: ref(true),
  leave: vi.fn(),
  stay: vi.fn(),
  allowLeave: vi.fn(),
});

describe("UiUnsavedChangesModal", () => {
  it("asks in Spanish and follows the guard's open state", () => {
    const guard = makeGuard();
    const w = mount(UnsavedChangesModal, { props: { guard } });
    expect(w.get("[data-open]").attributes("data-open")).toBe("true");
    expect(w.text()).toContain("¿Salir sin guardar?");
    expect(w.get("[data-testid=confirm]").text()).toBe("Salir sin guardar");
    expect(w.get("[data-testid=cancel]").text()).toBe("Seguir editando");
  });

  it("leaves from the confirm button and stays from the cancel button", async () => {
    const guard = makeGuard();
    const w = mount(UnsavedChangesModal, { props: { guard } });
    await w.get("[data-testid=confirm]").trigger("click");
    expect(guard.leave).toHaveBeenCalledOnce();
    await w.get("[data-testid=cancel]").trigger("click");
    expect(guard.stay).toHaveBeenCalled();
  });

  it("treats dismissing the dialog as staying", async () => {
    const guard = makeGuard();
    const w = mount(UnsavedChangesModal, { props: { guard } });
    await w.get("[data-testid=dismiss]").trigger("click");
    expect(guard.stay).toHaveBeenCalledOnce();
  });
});
