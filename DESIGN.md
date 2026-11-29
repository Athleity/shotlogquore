# ShotLog interface

ShotLog is used by an author recording an experiment, a reader checking files, and a researcher attesting to a replication. The main navigation leads directly to the record form, submitted runs and the ledger explanation.

Use a cool paper background, white or deep blue panels, indigo controls and teal network or success indicators. The canonical values and dark theme are in [styles.css](app/src/styles.css). Display titles use a local serif and fingerprints use a local monospace font. System sans serif handles forms and prose.

Keep file uploads and signing review separate so authors can inspect the canonical bytes before approving. Use text for every status and include the chain receipt when available. Display a shortened fingerprint alongside a copy control. Show the full fingerprint in the title and make it selectable when clipboard access is unavailable. Put status, error and empty states beside the action they describe.

Use single-column panels on small screens. Preserve table labels inside a horizontally scrollable history table. Keep labels visible, show keyboard focus, and keep controls usable in either color scheme. [App specification](docs/APP_SPEC.md).
