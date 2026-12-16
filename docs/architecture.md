# How a run works

```mermaid
flowchart LR
  Editor[React Flow editor] --> API[Next.js route handlers]
  Hook[Authenticated event] --> API
  API --> Store[SQLite transaction]
  Store --> Engine[Workflow engine]
  Engine --> Result[Trace and staged records]
  Result --> Store
  Offline[Offline editor] --> Engine
  Offline --> Local[Browser storage]
```

The same [TypeScript engine](../lib/engine.ts) processes editor tests, webhook calls and standalone runs. Drag positions are presentation data. Execution follows named output ports.

## Graph rules

- One trigger, up to 32 steps, at most one connection per output. Conditions require both Yes and No connections. Every other step follows Next or ends the run.
- A traversal from the trigger rejects repeated visits, including joins and cycles. This keeps branch execution deterministic. There are no loops, concurrent forks or merge steps.
- Payloads are flat objects with at most 32 text, number or boolean fields. Numeric comparisons require numbers. A transform writes a field from a template such as `Request from {{name}}`. Missing fields produce a failed trace.
- A record step stages a snapshot. Successful runs keep their records. Any later step failure discards all staged records while preserving the trace. Notifications only render a preview.

## Versioning and retries

Draft saves carry a revision for stale-write detection. Publishing saves a validated snapshot. Editing a draft leaves the version used for incoming events unchanged. The editor labels coordinate-only edits as Layout changed. These edits are saved as part of the draft but a manual run still carries the published execution version; changing workflow settings produces a draft run. Publishing saves a new full snapshot, including layout.

The server uses a SQLite immediate transaction to read, update and commit a workspace. A matching workflow ID, event key and payload returns the prior run even after a new version is published. Different data with an existing key returns HTTP 409. Keys are compared within each workflow. Manual tests intentionally create separate runs.

## Tradeoffs

One JSON document in SQLite makes local setup small and keeps the read, duplicate check and write atomic. Each request reads the full workspace. History grows without automatic cleanup, so this design suits small local demos. A larger installation would need separate indexed tables, bounded retention, access controls and durable job handling. The HTML edition uses browser storage without transactional cross-tab guarantees. Use a single tab.

The local server listens on 127.0.0.1. Its editor API has no user authentication. Do not expose it through a public proxy or store credentials in payloads. To reset a test workspace, stop the server and move the .data directory to a backup location. A fresh workspace loads on the next start.
