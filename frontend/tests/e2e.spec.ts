import { expect, test } from '@playwright/test'

test.describe('SIH26043 Public Landing, Auth Routing & Role-Based Dashboard E2E', () => {
  test('renders public landing at /, enforces auth & role guards, and verifies citizen dashboard', async ({ page }) => {
    const consoleErrors: string[] = []
    const serverErrors: string[] = []
    page.on('pageerror', (err) => consoleErrors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`)
    })

    // 1. Public landing page at / + global chatbot widget
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Make Local Problems Impossible to Ignore.')
    await expect(page.getByRole('button', { name: 'Toggle ChallengeCommons Assistant' })).toBeVisible()
    await page.getByRole('button', { name: 'Toggle ChallengeCommons Assistant' }).click()
    await expect(page.getByRole('region', { name: 'ChallengeCommons Assistant' })).toBeVisible()
    await page.getByRole('button', { name: 'How does email OTP verification work?' }).click()
    await expect(page.locator('.cb-msg.bot').nth(1)).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: 'Close assistant' }).click()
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

    // 4. /login signs in QA citizen account without role dropdown (uses registered role) and shows Forgot password
    await page.goto('/login')
    await expect(page.locator('.auth-card h1')).toBeVisible()
    await expect(page.getByLabel('Sign in as')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Forgot password?' })).toBeVisible()
    await page.fill('input[type="email"]', 'qa-auth-20261130@example.test')
    await page.fill('input[type="password"]', 'QaAuthTest!20261130')
    await page.click('button[type="submit"]')

    await expect(page.locator('header.db-topbar')).toBeVisible({ timeout: 20000 })
    await expect(page).toHaveURL(/\/dashboard\/citizen$/)

    // Verify role-based sidebar navigation (CITIZEN should NOT see admin/reviewer items)
    await expect(page.getByRole('button', { name: 'Review Queue' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'User & Role Management' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'System Monitoring' })).toHaveCount(0)

    // Navigate through Citizen sidebar sections
    for (const label of ['Submit Challenge', 'My Challenges', 'Explore Challenges', 'Profile']) {
      await page.getByRole('button', { name: label, exact: true }).click()
    }

    // Open Notification Center via Bell button
    await page.click('button.bell-btn')
    await expect(page.getByRole('heading', { name: 'Notification center' })).toBeVisible()

    // Verify manual URL navigation to unauthorized /dashboard/admin shows Access Denied
    await page.goto('/dashboard/admin')
    await expect(page.getByRole('heading', { name: 'You do not have permission to view this dashboard.' })).toBeVisible()
    await page.getByRole('button', { name: 'Return to Your Dashboard' }).click()
    await expect(page).toHaveURL(/\/dashboard\/citizen$/)

    // Check responsive viewports (Desktop, Tablet, Mobile) on citizen dashboard for horizontal overflow
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(vp)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
      expect(overflow).toBe(false)
    }

    // Authenticated user visiting / sees Open Dashboard option
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Open Dashboard', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Open Dashboard', exact: true }).click()
    await expect(page.locator('header.db-topbar')).toBeVisible()

    // Sign out returns to public landing page
    await page.click('button.avatar')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Make Local Problems Impossible to Ignore.')

    expect(consoleErrors).toEqual([])
    expect(serverErrors).toEqual([])
  })
})
