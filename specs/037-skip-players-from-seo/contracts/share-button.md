# Contract: UiShareButton

- **Props**: `title: string` (required), `url?: string` (defaults to public origin + current `fullPath`).
- **Render**: icon-only `UButton` with icon `mdi:share`, `aria-label` from `t("share.compartir")`, tooltip/title the same text.
- **Behavior** (`useSharePage`): native share when `navigator.share` exists; cancel is silent; otherwise copy and toast `share.enlaceCopiado`; copy failure toasts `share.noSePudoCompartir`.
- **Placement**: far right of the `StatisticsSubNav` container (`ml-auto shrink-0`, same row as the tabs, visible when the tabs wrap); beside the title on `players/[id]`. Hidden on statistics pages while `statisticsPublic` is off.
- **i18n keys** (es.json): `share.compartir`, `share.enlaceCopiado`, `share.noSePudoCompartir`.
