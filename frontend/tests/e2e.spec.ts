import { expect, test } from '@playwright/test'

test.describe('SIH26043 Frontend E2E & Responsiveness', () => {
  test('logs in, navigates all portals, checks console/network, and verifies responsive viewports', async ({ page }) => {
    const consoleErrors: string[] = []
    const serverErrors: string[] = []
    page.on('pageerror', (err) => consoleErrors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`)
    })

    await page.goto('/')
    await expect(page.locator('.auth-card h1')).toBeVisible()

    // Login with QA citizen account
    await page.fill('input[type="email"]', 'qa-auth-20261130@example.test')
    await page.fill('input[type="password"]', 'QaAuthTest!20261130')
    await page.click('button[type="submit"]')

    await expect(page.locator('header.topbar')).toBeVisible({ timeout: 10000 })

    // Verify role-based navigation (CITIZEN should NOT see Review Queue)
    await expect(page.getByRole('button', { name: 'Review Queue' })).toHaveCount(0)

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

    // Sign out and verify auth screen returns
    await page.click('button.avatar')
    await expect(page.locator('.auth-screen')).toBeVisible()

    expect(consoleErrors).toEqual([])
    expect(serverErrors).toEqual([])
  })
})
