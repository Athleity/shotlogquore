# ShotLog accessibility audit

The browser checks used the locally built release candidate in Chrome. They covered five viewport widths from 320 to 1440 px and included a reduced-motion browser setting. The checks use applicable WCAG 2.2 AA criteria. [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [UI and UX audit](UI_UX_AUDIT.md).

| Check | Status | Evidence |
|---|---|---|
| Keyboard entry and visible focus | PASS | Tab reached Skip to content with a visible outline. Keyboard activation of Dashboard focused its main content. Back restored the homepage. |
| Form labels and status announcements | PASS | The workflow located native inputs through their labels and confirmed announced states for validation, proof verification, RPC failure and wallet recovery. |
| Scoped layout and chart alternatives | PASS | The five-width sweep reported no document overflow. Circuit and counts include named regions or tables. The signed-message and hash fields remain copyable. |
| Palette contrast | PASS | Six primary foreground and background pairs in each theme met 4.5:1. The lowest measured ratio was 5.94:1. |
| Live screen reader, all focus paths, touch-device and zoom validation | NOT TESTED | Perform full mobile touch, 200 percent zoom, screen-reader verification, and the approved wallet extension flow as part of release acceptance. |

The PASS rows refer to the named browser checks. WCAG conformance needs broader testing across representative devices, content and assistive technology.
