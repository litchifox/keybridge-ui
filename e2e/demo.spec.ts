import { expect, test } from '@playwright/test'

test.describe('Keybridge Demo Console (Mock Mode)', () => {
  test('renders policies, syncs filters to URL, and supports RBAC persona switch', async ({
    page,
  }) => {
    await page.goto('/demo/')
    await expect(page.getByText('POL-STD-50M')).toBeVisible()
    await expect(page.getByRole('button', { name: '新增策略' })).toBeVisible()

    // Filter syncs to URL query parameters.
    const search = page.getByPlaceholder('按编码或名称搜索')
    await search.fill('200M')
    await search.press('Enter')
    await expect(page).toHaveURL(/keyword=200M/)
    await expect(page.getByText('POL-PRO-200M')).toBeVisible()
    await expect(page.getByText('POL-STD-50M')).toHaveCount(0)

    // Switch persona to read-only Viewer: write/export buttons disappear.
    await page.getByRole('combobox', { name: '切换演示角色' }).click()
    await page.getByTitle('Bob (只读用户)').click()
    await expect(page.getByRole('button', { name: '新增策略' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '导出 CSV' })).toHaveCount(0)
  })

  test('maps backend 422 fieldErrors into form and creates a new policy', async ({
    page,
  }) => {
    await page.goto('/demo/policies')
    await page.getByRole('button', { name: '新增策略' }).click()

    await page.getByLabel('策略编码').fill('POL-STD-50M')
    await page.getByLabel('策略名称').fill('重复测试策略')
    await page.getByLabel('限速上限 (Mbps)').fill('100')
    await page.getByRole('button', { name: /确\s*定/ }).click()

    await expect(page.getByText('该策略编码已存在')).toBeVisible()

    await page.getByLabel('策略编码').fill('POL-NEW-300M')
    await page.getByRole('button', { name: /确\s*定/ }).click()

    await expect(page.getByText('POL-NEW-300M')).toBeVisible()
  })

  test('handles session expiration and recovers cleanly', async ({ page }) => {
    await page.goto('/demo/policies')
    await expect(page.getByText('POL-STD-50M')).toBeVisible()

    await page.getByRole('button', { name: '模拟过期' }).click()
    await expect(page.getByText('Mock 会话未登录或已过期')).toBeVisible()

    await page.getByRole('button', { name: /模拟登录/ }).click()
    await expect(page.getByText('POL-STD-50M')).toBeVisible()
  })

  test('supports 3-level menus and multi-tab Keep-Alive with isolated URL filters', async ({
    page,
  }) => {
    await page.goto('/demo/policies')
    await expect(page.getByText('POL-STD-50M')).toBeVisible()

    // Apply a filter on Policies tab.
    const search = page.getByPlaceholder('按编码或名称搜索')
    await search.fill('200M')
    await search.press('Enter')
    await expect(page).toHaveURL(/keyword=200M/)

    // Expand 3rd-level menu: 策略与治理 -> 可观测性 -> 多页签保活实验.
    await page.getByText('可观测性').click()
    await page.getByRole('link', { name: '多页签保活实验' }).click()
    await expect(page).toHaveURL(/\/demo\/keep-alive-lab/)

    // Mutate local state inside Keep-Alive Lab tab.
    await page.getByRole('button', { name: '计数 +1' }).click()
    await page.getByRole('button', { name: '计数 +1' }).click()
    await page.getByLabel('未保存草稿').fill('keep-alive draft survives switch')

    // Open a 3rd tab: 审计日志.
    await page.getByRole('link', { name: '审计日志', exact: true }).click()
    await expect(page).toHaveURL(/\/demo\/audit-logs/)
    await expect(page.getByText('LOG-2001')).toBeVisible()

    // Switch back to Keep-Alive Lab tab via tab bar and verify state is preserved.
    await page.getByRole('tab', { name: /多页签保活实验/ }).click()
    await expect(page.getByLabel('未保存草稿')).toHaveValue(
      'keep-alive draft survives switch',
    )
    await expect(page.locator('.ant-statistic-content-value')).toHaveText('2')

    // Switch back to Policies tab and verify its isolated query filter survived.
    await page.getByRole('tab', { name: /策略管理/ }).click()
    await expect(page).toHaveURL(/\/demo\/policies\?.*keyword=200M/)
    const activePane = page.locator('[aria-hidden="false"]')
    await expect(activePane.getByText('POL-PRO-200M')).toBeVisible()
    await expect(activePane.getByText('POL-STD-50M')).toHaveCount(0)

    // Close Audit Logs tab and confirm 2 tabs remain.
    await page
      .getByRole('tab', { name: /审计日志/ })
      .locator('..')
      .locator('.ant-tabs-tab-remove')
      .click()
    await expect(page.getByRole('tab', { name: /审计日志/ })).toHaveCount(0)
    await expect(page.getByRole('tab')).toHaveCount(2)
  })
})
