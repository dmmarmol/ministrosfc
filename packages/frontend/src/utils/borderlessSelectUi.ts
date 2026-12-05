/**
 * `ui` slots for a USelectMenu that looks like plain text until it is hovered,
 * focused or open: only then do the border and the down chevron appear. Same
 * feel as `UiStatField`. Merge with the component's own slots.
 */
export const borderlessSelectUi = {
  base: [
    "justify-between bg-transparent ring-transparent",
    "hover:bg-elevated hover:ring-accented",
    "focus-visible:ring-primary data-[state=open]:ring-primary",
  ].join(" "),
  trailingIcon: [
    "opacity-0 transition-opacity",
    "group-hover:opacity-100 group-focus-visible:opacity-100",
    "group-data-[state=open]:opacity-100",
  ].join(" "),
};
