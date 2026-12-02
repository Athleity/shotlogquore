# ShotLog interface

ShotLog is used by an author recording an experiment, a reader checking files, and a researcher attesting to a replication. The main navigation leads to the dashboard, record form, run history, verification and comparison.

Use pale paper or deep green surfaces, green primary controls and teal indicators for network and success states. The canonical values and dark theme are in [styles.css](app/src/styles.css). Display titles use a local serif and fingerprints use a local monospace font. System sans serif handles forms and prose.

Keep file uploads and signing review separate so authors can inspect the canonical bytes before approving. Use text for every status and include the chain receipt when available. Display a shortened fingerprint alongside a copy control. Show the full fingerprint in the title and make it selectable when clipboard access is unavailable. Put status, error and empty states beside the action they describe.

Use single-column panels on small screens. Run table rows stack with visible labels at phone widths and retain their table semantics. Keep labels visible, show keyboard focus, and keep controls usable in either color scheme. [App specification](docs/APP_SPEC.md).
