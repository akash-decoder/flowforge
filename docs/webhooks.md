# Local webhook walkthrough

Use Node.js 24. From PowerShell in the project folder, generate a temporary local key and start the server.

```powershell
$env:FLOWFORGE_WEBHOOK_KEY = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$env:FLOWFORGE_WEBHOOK_KEY
npm run dev
```

Copy that key privately into a second PowerShell window when prompted. Keep keys out of source control and screenshots.

```powershell
$key = Read-Host 'Local webhook key'
$headers = @{ Authorization = "Bearer $key"; "Idempotency-Key" = "inquiry-001" }
$body = @{ name = "Alex"; service = "Design"; budget = 4200 } | ConvertTo-Json
$uri = "http://127.0.0.1:3000/api/hooks/lead-intake"
Invoke-RestMethod -Method Post -Uri $uri -Headers $headers -ContentType "application/json" -Body $body
```

Repeat the last command. Both responses should have the same run ID. Open **Runs** and refresh to inspect the saved execution. Change the budget and regenerate the body with the same key to check the 409 response. A new event needs a different key.

## Contract

- POST /api/hooks/{workflowId} accepts JSON up to 64 KiB. Find the ID under Editor help. Publish a version before sending an event.
- Use a bearer key and an Idempotency-Key of 1 to 80 letters, numbers, hyphens or underscores. Without a configured server key, the endpoint returns 401.
- A processed event returns HTTP 200 with id, status and version. Check status for success or failed. A matching retry replays the original outcome, including failures. Invalid input returns 400, a non-JSON content type 415, and a body over 64 KiB 413. Requests from an unexpected host or origin return 403. Unexpected server failures return a generic 500 response without internal details.
- The editor uses GET /api/workspace to load state and POST /api/workspace for save, publish and test commands. See [the schema](../lib/workspace.ts). These routes are for the local user only.
