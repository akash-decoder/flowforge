// Server-only settings. Never pass the webhook key to the editor or offline bundle.
export const workspaceDirectory = () => process.env.FLOWFORGE_DIR || '.data'
export const webhookKey = () => process.env.FLOWFORGE_WEBHOOK_KEY
