# FlowForge

[**Live demo**](https://flowforge-demo-theta.vercel.app/) · [**Source code**](https://github.com/akash-decoder/flowforge)

Build a branching workflow in the visual editor, run sample JSON, and inspect the result step by step. FlowForge supports versioned workflows and run history. The live demo runs entirely in the browser with no sign-in; the single-user local edition uses Next.js and SQLite. Both share a TypeScript execution engine.

![FlowForge editor showing a lead routed to a qualified or nurture collection](docs/editor.png)

## Try the demo (no install)

Open the [latest successful verification run](https://github.com/akash-decoder/flowforge/actions/workflows/ci.yml?query=branch%3Amain+is%3Asuccess), download **flowforge-offline** from Artifacts, and open **FlowForge.html** in Chromium. GitHub may ask you to sign in to download the artifact. The demo runs locally with fictional data and does not call the server. In **Run workflow**, pick **Qualified**, **Nurture**, or **Missing name**, then **Start run**.

![Three real demo runs: qualified lead, nurture lead, and failed run with no saved record](docs/demo.gif)

## Run the local server

Use Node.js 24 and npm. From the repository root, run the following commands.

```sh
npm ci
npm run dev
```

Open [the local editor](http://127.0.0.1:3000) and choose **Run workflow** then **Start run**.

| Change to sample input | Expected result |
| --- | --- |
| Keep the original budget of 4200 | A qualified lead and a team message preview |
| Set budget to 1500 | A nurture record, with the notification skipped |
| Keep 4200 and remove the name | The message step fails and the staged record is discarded |

Open **Runs** and select a step to inspect its output. **Records** contains the writes from successful runs. All examples use fictional leads. Previews stay on your computer.

### Standalone demo

Run `npm run demo` and open `dist/FlowForge.html` in a Chromium browser. The file bundles its fonts, styles and execution engine. This edition uses browser storage and works without a running server. Browser privacy settings, moving the file or clearing local storage can affect saved data. Webhooks require the server edition.

## Build a workflow

1. Open the workflow name menu. Start with a blank workflow or one of two templates.
2. Select **Add step** to add a condition, transformation, saved record or notification preview. Drag a connection from a right port to a left port, or choose the next step in settings. Click a line to disconnect it. On narrow screens, use the list view.
3. Select **Save** for an editable draft. Publishing validates the graph and creates a local version. A run from the editor saves and tests the current draft. An incoming event uses the latest published version.
4. Restore an older version through the workflow name menu. Edit and publish it to create a new version.

## Verification

```sh
npm run typecheck
npm test
npm run build
npm run demo
npx playwright install chromium
npm run e2e
```

The browser tests use an isolated database and a production server on port 3198. Set CHROME_PATH to use an installed Chromium executable. The [test suite](tests) covers branching, input errors, cycle detection, conditional writes, version snapshots, duplicate events, both editions and a phone-sized viewport.

## Project structure

| Folder | Responsibility |
| --- | --- |
| `app/` | Next.js page, styling and HTTP route handlers |
| `components/` | React editor, graph canvas, input and trace panels, run history |
| `lib/` | Shared graph rules, execution, versioning, and server/offline client adapter |
| `lib/server/` | Environment settings, HTTP validation and SQLite persistence |
| `tests/` | Engine, API and Playwright checks for both editions |
| `scripts/` | Standalone demo bundling and dependency notices |

Optional settings are documented in [`.env.example`](.env.example). For the local server, copy it to `.env.local` if you need to customize storage or enable webhooks. Use a newly generated private webhook key and never commit it.

## Design and scope

[Engine and storage decisions](docs/architecture.md) · [Local webhook guide](docs/webhooks.md) · [Verification runs](https://github.com/akash-decoder/flowforge/actions)

FlowForge 0.1 is a local prototype. Keep it on loopback and use test data. The editor has no sign-in. It stores inputs and step outputs in plain text. It has no external message delivery, background workers, multi-user permissions or hosted service.
