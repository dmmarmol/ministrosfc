/**
 * Global Vitest test setup for packages/frontend.
 *
 * Registers lightweight stubs for nuxt/ui components that cannot be resolved
 * via `resolveComponent()` in the happy-dom environment (they are auto-
 * imported only in the Nuxt runtime, not in Vitest).
 *
 * Also registers the real local components that Nuxt would auto-import so
 * component trees like StatsTableByPlayer → StatsTable → UTable
 * resolve correctly in tests.
 */
import { config } from "@vue/test-utils";
import { computed, defineComponent, h, ref } from "vue";
import { vi } from "vitest";
import messages from "../i18n/locales/es.json";
import UiSheetBand from "../src/components/ui/Sheet/Band.vue";
import UiSheetHeading from "../src/components/ui/Sheet/Heading.vue";
import UiSheetMessage from "../src/components/ui/Sheet/Message.vue";
import UiSheetTitle from "../src/components/ui/Sheet/Title.vue";
import UiSheetTotals from "../src/components/ui/Sheet/Totals.vue";

vi.mock("#build/nuxt.config.mjs", () => ({
  default: {},
}));

if (!("computed" in globalThis)) {
  Object.assign(globalThis, { computed });
}

if (!("h" in globalThis)) {
  Object.assign(globalThis, { h });
}

if (!("ref" in globalThis)) {
  Object.assign(globalThis, { ref });
}

/**
 * `useI18n` is auto-imported by @nuxtjs/i18n in the Nuxt runtime. Tests get a
 * stand-in that resolves keys against the real Spanish messages (named
 * `{param}` interpolation and `a | b` plurals), so assertions keep reading
 * the text users see.
 */
export function translate(
  key: string,
  params?: Record<string, unknown> | number,
  count?: number,
): string {
  const found = key
    .split(".")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      messages,
    );
  if (typeof found !== "string") return key;
  const n = typeof params === "number" ? params : count;
  const values = typeof params === "object" && params ? params : {};
  const forms = found.split("|").map((f) => f.trim());
  const chosen =
    forms.length > 1 ? (forms[n === 1 ? 0 : 1] ?? forms[0]!) : forms[0]!;
  return chosen
    .replace(/\{'(.)'\}/g, "$1")
    .replace(/\{(\w+)\}/g, (_, name) =>
    String(name === "n" || name === "count" ? (n ?? values[name]) : values[name]),
  );
}
if (!("useI18n" in globalThis)) {
  Object.assign(globalThis, {
    useI18n: () => ({ t: translate, locale: ref("es") }),
  });
}

const UiPositionLabelStub = defineComponent({
  name: "UiPositionLabel",
  props: {
    position: { type: [String, Number, null], default: null },
  },
  setup(props) {
    return () => h("span", props.position ?? "");
  },
});

if (!("resolveComponent" in globalThis)) {
  Object.assign(globalThis, {
    resolveComponent: (name: string) => {
      const registry = config.global.components as Record<string, unknown>;
      return registry[name] ?? name;
    },
  });
}

/**
 * Minimal UTable stub that mirrors the slot contract of the real component:
 *  - #loading-state  → rendered inside a wrapper when `loading` is true
 *  - #empty-state    → rendered inside a wrapper when rows is empty
 *  - #<key>-header   → rendered inside each <th>
 *  - #<key>-data     → rendered inside each <td>
 */
const UTableStub = defineComponent({
  name: "UTable",
  props: {
    columns: { type: Array, default: () => [] },
    data: { type: Array, default: () => [] },
    rows: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    sortKey: { type: String, default: null },
    sortDir: { type: String, default: null },
  },
  emits: ["sort"],
  setup(props, { slots, emit }) {
    return () => {
      type Col = {
        key?: string;
        label?: string;
        accessorKey?: string;
        header?: string | ((ctx: unknown) => unknown);
        cell?: (ctx: {
          row: {
            original: Row;
            getValue: (key: string) => unknown;
          };
        }) => unknown;
        sortable?: boolean;
      };
      type Row = Record<string, unknown>;

      const cols = props.columns as Col[];
      const rows = (
        (props.data as Row[])?.length ? props.data : props.rows
      ) as Row[];

      if (props.loading) {
        return h(
          "div",
          { "data-testid": "u-table-loading", class: "animate-pulse" },
          [slots["loading-state"]?.() ?? []],
        );
      }

      if (!rows.length) {
        return h("div", { "data-testid": "u-table-empty" }, [
          slots["empty-state"]?.() ?? "Sin datos",
        ]);
      }

      return h("table", [
        h(
          "thead",
          h(
            "tr",
            cols.map((col) => {
              const key = col.accessorKey ?? col.key ?? "";
              const customHeader =
                typeof col.header === "function"
                  ? col.header({
                      column: {
                        getIsSorted: () =>
                          props.sortKey === key
                            ? props.sortDir === "asc"
                              ? "asc"
                              : "desc"
                            : false,
                        toggleSorting: () => emit("sort", key),
                      },
                    })
                  : null;
              const headerLabel =
                typeof col.header === "string"
                  ? col.header
                  : typeof col.header === "function"
                    ? String((col as { label?: string }).label ?? key)
                    : (col.label ?? key);
              const sortIndicator =
                props.sortKey === key
                  ? props.sortDir === "asc"
                    ? " ↑"
                    : props.sortDir === "desc"
                      ? " ↓"
                      : ""
                  : "";
              const header = col.sortable
                ? h(
                    "button",
                    {
                      type: "button",
                      title: (col as { title?: string }).title,
                      onClick: () => emit("sort", key),
                    },
                    customHeader ?? `${headerLabel}${sortIndicator}`,
                  )
                : h(
                    "span",
                    { title: (col as { title?: string }).title },
                    customHeader ?? headerLabel,
                  );

              return h(
                "th",
                { "data-key": key },
                slots[`${key}-header`]?.({ column: col }) ?? header,
              );
            }),
          ),
        ),
        h(
          "tbody",
          rows.map((row, idx) =>
            h(
              "tr",
              { "data-idx": idx },
              cols.map((col) => {
                const key = col.accessorKey ?? col.key ?? "";
                const rowApi = {
                  original: row,
                  getValue: (cellKey: string) => row[cellKey],
                };
                const renderedCell = col.cell
                  ? col.cell({ row: rowApi })
                  : String(row[key] ?? "");

                return h(
                  "td",
                  { "data-key": key },
                  slots[`${key}-data`]?.({
                    column: col,
                    row,
                    index: idx,
                    getRowData: (d: unknown) => d ?? row[key],
                  }) ?? renderedCell,
                );
              }),
            ),
          ),
        ),
      ]);
    };
  },
});

const USelectMenuStub = defineComponent({
  name: "USelectMenu",
  props: {
    modelValue: { type: [String, Number, Object], default: undefined },
    items: { type: Array, default: () => [] },
    valueKey: { type: String, default: "value" },
    labelKey: { type: String, default: "label" },
    placeholder: { type: String, default: "" },
    clear: { type: Boolean, default: false },
    loading: { type: Boolean, default: false },
  },
  emits: ["update:modelValue", "update:model-value", "clear", "create"],
  setup(props, { emit }) {
    const getValue = (item: unknown) => {
      if (item && typeof item === "object" && props.valueKey in item) {
        return (item as Record<string, unknown>)[props.valueKey];
      }

      return item;
    };

    const getLabel = (item: unknown) => {
      if (item && typeof item === "object" && props.labelKey in item) {
        return String((item as Record<string, unknown>)[props.labelKey] ?? "");
      }

      return String(item ?? "");
    };

    return () =>
      h("div", { "data-testid": "u-select-menu" }, [
        h(
          "select",
          {
            value: props.modelValue == null ? "" : String(props.modelValue),
            onChange: (event: Event) => {
              const target = event.target as HTMLSelectElement;
              emit("update:modelValue", target.value);
              emit("update:model-value", target.value);
            },
          },
          [
            h("option", { value: "" }, props.placeholder),
            ...(props.items as unknown[]).map((item) =>
              h(
                "option",
                { value: String(getValue(item) ?? "") },
                getLabel(item),
              ),
            ),
          ],
        ),
        props.clear
          ? h(
              "button",
              {
                type: "button",
                "data-testid": "u-select-clear",
                onClick: () => emit("clear"),
              },
              "clear",
            )
          : null,
      ]);
  },
});

const UButtonStub = defineComponent({
  name: "UButton",
  setup(_props, { attrs, slots }) {
    return () => h("button", attrs, slots.default?.());
  },
});

const UInputStub = defineComponent({
  name: "UInput",
  props: {
    modelValue: { type: String, default: "" },
    type: { type: String, default: "text" },
    placeholder: { type: String, default: "" },
  },
  emits: ["update:modelValue", "input"],
  setup(props, { attrs, emit }) {
    return () =>
      h("input", {
        ...attrs,
        type: props.type,
        placeholder: props.placeholder,
        value: props.modelValue,
        onInput: (event: Event) => {
          const target = event.target as HTMLInputElement;
          emit("update:modelValue", target.value);
          emit("input", event);
        },
      });
  },
});

/** Mirrors the contract of Nuxt UI USwitch: v-model boolean, label, description, disabled. */
const USwitchStub = defineComponent({
  name: "USwitch",
  inheritAttrs: false,
  props: {
    modelValue: { type: Boolean, default: false },
    label: { type: String, default: "" },
    description: { type: String, default: "" },
    disabled: { type: Boolean, default: false },
  },
  emits: ["update:modelValue"],
  setup(props, { attrs, emit }) {
    return () =>
      h("div", [
        h("button", {
          ...attrs,
          type: "button",
          role: "switch",
          "aria-checked": String(props.modelValue),
          disabled: props.disabled,
          onClick: () => emit("update:modelValue", !props.modelValue),
        }),
        props.label ? h("span", { "data-slot": "label" }, props.label) : null,
        props.description
          ? h("span", { "data-slot": "description" }, props.description)
          : null,
      ]);
  },
});

/**
 * Mirrors Nuxt UI 4 UAlert: renders the title/description, a close button when
 * `close` is set that emits `update:open` with false, and does NOT hide itself
 * (the parent decides, like the real component).
 */
const UAlertStub = defineComponent({
  name: "UAlert",
  inheritAttrs: false,
  props: {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    variant: { type: String, default: "solid" },
    color: { type: String, default: "primary" },
    close: { type: [Boolean, Object], default: false },
    actions: { type: Array, default: () => [] },
  },
  emits: ["update:open"],
  setup(props, { attrs, emit }) {
    return () =>
      h(
        "div",
        {
          ...attrs,
          role: "alert",
          "data-variant": props.variant,
          "data-color": props.color,
        },
        [
          props.title ? h("p", { "data-slot": "title" }, props.title) : null,
          props.description
            ? h("p", { "data-slot": "description" }, props.description)
            : null,
          ...(props.actions as Array<{ label?: string; onClick?: () => void }>).map(
            (action) =>
              h(
                "button",
                {
                  type: "button",
                  "data-slot": "action",
                  onClick: () => action.onClick?.(),
                },
                action.label,
              ),
          ),
          props.close
            ? h(
                "button",
                {
                  type: "button",
                  "data-slot": "close",
                  "aria-label": typeof props.close === "object" ? ((props.close as Record<string, string>)["aria-label"] ?? "Cerrar") : "Cerrar",
                  onClick: () => emit("update:open", false),
                },
                "×",
              )
            : null,
        ],
      );
  },
});

const UiUserRoleSelectStub = defineComponent({
  name: "UiUserRoleSelect",
  props: {
    modelValue: { type: String, default: "" },
  },
  emits: ["update:modelValue"],
  setup(props, { emit, attrs }) {
    return () =>
      h(
        "select",
        {
          ...attrs,
          value: props.modelValue,
          onChange: (event: Event) => {
            const target = event.target as HTMLSelectElement;
            emit("update:modelValue", target.value);
          },
        },
        [
          h("option", { value: "" }, "Todos"),
          h("option", { value: "PLAYER" }, "Player"),
          h("option", { value: "DT" }, "DT"),
          h("option", { value: "EDITOR" }, "Editor"),
          h("option", { value: "ADMIN" }, "Admin"),
        ],
      );
  },
});

/** The real notice is tested on its own; pages only need to know it is placed. */
const UiPlayerActiveRuleNoticeStub = defineComponent({
  name: "UiPlayerActiveRuleNotice",
  setup: () => () => h("div", { "data-testid": "active-rule-notice" }),
});

/** The real button is tested on its own; pages only need to know it is placed. */
const UiShareButtonStub = defineComponent({
  name: "UiShareButton",
  props: { title: { type: [String, Function], default: "" }, url: { type: String, default: undefined } },
  setup: () => () => h("button", { type: "button", "data-testid": "share-button" }),
});

/** The real bar is tested on its own; layouts only need to know it is placed. */
const UiPageLoadingBarStub = defineComponent({
  name: "UiPageLoadingBar",
  setup: () => () => h("div", { "data-testid": "page-loading-bar-stub" }),
});

config.global.components = {
  UTable: UTableStub,
  USelectMenu: USelectMenuStub,
  UButton: UButtonStub,
  UInput: UInputStub,
  USwitch: USwitchStub,
  UAlert: UAlertStub,
  // Nuxt renders ClientOnly children after hydration; tests render them at once.
  ClientOnly: defineComponent({
    name: "ClientOnly",
    setup(_props, { slots }) {
      return () => slots.default?.();
    },
  }),
  UiPlayerActiveRuleNotice: UiPlayerActiveRuleNoticeStub,
  UiShareButton: UiShareButtonStub,
  UiPageLoadingBar: UiPageLoadingBarStub,
  UiUserRoleSelect: UiUserRoleSelectStub,
  UiPositionLabel: UiPositionLabelStub,
  UiSheetBand,
  UiSheetHeading,
  UiSheetMessage,
  UiSheetTitle,
  UiSheetTotals,
};
