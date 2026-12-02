# ShotLog design system

The interface uses warm neutral surfaces, dark green text and an actual Diana record as its visual reference. Research actions stay close to the evidence they affect. The page header gives direct access to the dashboard, record creation, history, verification, and comparison. Wallet status and setup are available from the network label. [App style tokens](../app/src/styles.css), [route audit](UI_UX_AUDIT.md).

| Role | Light | Dark |
|---|---|---|
| Page surface | `#f3f5ee` | `#101a17` |
| Record surface | `#fffffb` | `#172520` |
| Text | `#172820` | `#f1f5eb` |
| Secondary text | `#4e6257` | `#adbdaf` |
| Primary control | `#21543c` | `#cfeba8` |
| Focus | `#096e5f` | `#9bd8cb` |

Georgia is used for page headings, system sans for reading and controls, and a system monospace stack for hashes and numeric identifiers. The shared content width is 74 rem with a 56 rem reading width. Borders and surface differences identify fields and controls. Visibility and wording carry success, mismatch, unavailable and pending states.

- **Buttons and forms** use visible labels, native inputs, clear primary actions and inline recovery. The record form starts with experiment files and settings. The signing message and transaction publish controls have distinct sections. Details disclose the exact payload and evidence without hiding the current transaction state.
- **Tables and identifiers** use aligned numeric columns and copy buttons with confirmation. History rows stack with visible column labels on phones. Scrollable scientific tables and diagrams use labelled regions and keep the document within the viewport.
- **Circuit diagrams** render only supported operations parsed from a supplied OpenQASM circuit. The adjacent table exposes the operations in source order. Histograms use measurements from the checked counts file and show observed probabilities and declared-shot status.
- **Feedback and motion** use visible focus, text, and live status. The interfaces work with reduced motion and use no animated transaction progress.
- **Icons and imagery** use the ShotLog mark and a real local rendering of Diana Run 1. The public homepage screenshot links to the live ledger record.

Data colours and text alternatives follow the applicable principles in the WCAG and Carbon visualization references. [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [Carbon data visualization](https://www.carbondesignsystem.com/building-blocks/data-visualization/color-palettes).
