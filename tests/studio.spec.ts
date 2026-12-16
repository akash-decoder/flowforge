import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
for (const mode of ['server', 'offline']) {
  test(mode + ' supports both paths, failed input and persisted run history', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(mode === 'offline' ? pathToFileURL(resolve('dist/FlowForge.html')).href : '/')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await expect(page.locator('.step')).toHaveCount(5)
    await button('Run workflow').click()
    await button('Start run').click()
    await expect(page.getByText('Run completed')).toBeVisible()
    await expect(page.locator('aside')).toContainText('Qualified leads')
    await button('Run workflow').click()
    await button('Nurture').click()
    await button('Start run').click()
    await expect(page.locator('aside')).toContainText('Nurture list')
    await button('Run workflow').click()
    await button('Missing name').click()
    await button('Start run').click()
    await expect(page.getByText('Run failed')).toBeVisible()
    await expect(page.locator('aside')).toContainText('0 records saved')
    await page.reload()
    await button('Runs').click()
    await expect(page.locator('.row')).toHaveCount(3)
    await button('Records').click()
    await expect(page.locator('.row')).toHaveCount(2)
    expect(errors).toEqual([])
  })
}
test('create, connect, publish and restore a draft', async ({ page }) => {
  await page.goto('/')
  await page.locator('button.name').click()
  await page.getByText('Blank workflow').click()
  await page.getByText('Add step').click()
  await page.locator('.palette').getByText('Save record').click()
  await page.getByLabel('Collection').fill('New customers')
  await page.getByLabel('Close panel').click()
  await page.locator('.step').getByText('Manual input').click()
  await page.getByLabel('Next step').selectOption({ label: 'Save lead' })
  await page.getByLabel('Close panel').click()
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByText('Published v1')).toBeVisible()
  await page.getByLabel('Rename workflow').click()
  await page.getByLabel('Workflow name').fill('Changed draft')
  let finishSave!: () => void
  const holdSave = new Promise<void>((resolve) => {
    finishSave = resolve
  })
  await page.route('**/api/workspace', async (route) => {
    if (route.request().method() === 'POST' && route.request().postDataJSON()?.type === 'save') {
      await holdSave
    }
    await route.continue()
  })
  try {
    await page.getByText('Save name').click()
    await expect(page.locator('.name')).toBeDisabled()
  } finally {
    finishSave()
  }
  await expect(page.getByText('Draft saved', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Changed draft', exact: true }).click()
  await page.getByText('v1 · Untitled workflow').click()
  await expect(page.locator('.name')).toHaveText('Untitled workflow')
})
test('authenticated webhook and duplicate event semantics', async ({ request }) => {
  const url = '/api/hooks/lead-intake',
    headers = { Authorization: 'Bearer test-fixture-key', 'Idempotency-Key': 'test-10' },
    data = { budget: 10 }
  expect((await request.post(url, { data })).status()).toBe(401)
  const [first, second] = await Promise.all([
    request.post(url, { headers, data }),
    request.post(url, { headers, data }),
  ])
  expect(first.status()).toBe(200)
  expect((await first.json()).id).toBe((await second.json()).id)
  expect((await request.post(url, { headers, data: { budget: 20 } })).status()).toBe(409)
})
test('phone layout provides a readable list and working editor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(pathToFileURL(resolve('dist/FlowForge.html')).href)
  await expect(page.getByRole('button', { name: 'Add step' })).toBeVisible()
  await page.locator('.stepList').getByText('Check budget', { exact: true }).click()
  await page.getByLabel('Value', { exact: true }).fill('5000')
  await page.getByRole('button', { name: 'Close panel' }).click()
  await page.getByRole('button', { name: 'Run workflow' }).click()
  await page.getByRole('button', { name: 'Start run' }).click()
  await expect(page.locator('aside')).toContainText('Nurture list')
})

test('editor can retry after the first workspace load fails', async ({ page }) => {
  await page.route('**/api/workspace', (route) =>
    route.fulfill({ status: 500, json: { error: 'Workspace temporarily unavailable.' } }),
  )
  await page.goto('/')
  await expect(page.locator('main').getByRole('alert')).toHaveText(
    'Workspace temporarily unavailable.',
  )
  await page.unroute('**/api/workspace')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('button', { name: 'Run workflow' })).toBeVisible()
})
