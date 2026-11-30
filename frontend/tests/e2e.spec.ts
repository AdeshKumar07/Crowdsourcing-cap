import { expect, test } from '@playwright/test'

test.describe('SIH26043 Public Landing, Auth Routing & Dashboard E2E', () => {
  test('renders public landing at /, enforces auth on /dashboard, supports /register & /login, and verifies dashboard', async ({ page }) => {
    const consoleErrors: string[] = []
    const serverErrors: string[] = []
    page.on('pageerror', (err) => consoleErrors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`)
    })

    // 1. Public landing page at /
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Make Local Problems Impossible to Ignore.')
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(vp)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
      expect(overflow).toBe(false)
    }

    // 2. Protected route /dashboard requires authentication
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/dashboard')
    await expect(page.locator('.auth-card h1')).toBeVisible()

    // 3. /register shows registration form and role selector (without PLATFORM_ADMIN)
    await page.goto('/register')
    await expect(page.getByLabel('Your name')).toBeVisible()
    await expect(page.getByLabel('Select your role')).toBeVisible()
    await expect(page.locator('select option[value="PLATFORM_ADMIN"]')).toHaveCount(0)

    // 4. /login signs in QA citizen account with Citizen role and enters dashboard
    await page.goto('/login')
    await expect(page.locator('.auth-card h1')).toBeVisible()
    await page.fill('input[type="email"]', 'qa-auth-20261130@example.test')
    await page.selectOption('select', 'CITIZEN')
    await page.fill('input[type="password"]', 'QaAuthTest!20261130')
    await page.click('button[type="submit"]')

    await expect(page.locator('header.topbar')).toBeVisible({ timeout: 20000 })

    // Verify role-based navigation (CITIZEN should NOT see Review Queue or Monitoring)
    await expect(page.getByRole('button', { name: 'Review Queue' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Monitoring' })).toHaveCount(0)

    // Navigate through all main portals
    for (const label of ['Universities', 'Students', 'Mentors', 'Teams', 'Industry', 'Projects', 'Analytics']) {
      await page.getByRole('button', { name: label, exact: true }).click()
      await expect(page.locator('h2').first()).toBeVisible()
    }

    // Open Notification Center via Bell button
    await page.click('button.bell-btn')
    await expect(page.getByRole('heading', { name: 'Notification center' })).toBeVisible()

    // Check responsive viewports (Desktop, Tablet, Mobile) for horizontal overflow
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(vp)
      await page.getByRole('button', { name: 'Analytics', exact: true }).click()
      await expect(page.locator('h2').first()).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
      expect(overflow).toBe(false)
    }

    // Authenticated user visiting / sees Go to Dashboard / Open Dashboard option
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Open Dashboard', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Open Dashboard', exact: true }).click()
    await expect(page.locator('header.topbar')).toBeVisible()

    // Sign out returns to public landing page
    await page.click('button.avatar')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Make Local Problems Impossible to Ignore.')

    expect(consoleErrors).toEqual([])
    expect(serverErrors).toEqual([])
  })
})
