import { describe, expect, it } from 'vitest'
import {
  buildTabHref,
  closeAllWorkspaceTabs,
  closeOtherWorkspaceTabs,
  closeRightWorkspaceTabs,
  closeWorkspaceTab,
  refreshWorkspaceTab,
  syncRouteToTabs,
  type WorkspaceTab,
} from './tab-state'

describe('workspace tab state helpers', () => {
  const tabA: WorkspaceTab = {
    key: '/policies',
    title: 'Policies',
    search: '?keyword=200M',
    hash: '',
    refreshKey: 0,
  }
  const tabB: WorkspaceTab = {
    key: '/audit-logs',
    title: 'Audit Logs',
    search: '',
    hash: '',
    refreshKey: 0,
  }
  const tabC: WorkspaceTab = {
    key: '/keep-alive-lab',
    title: 'Keep-Alive Lab',
    search: '',
    hash: '',
    refreshKey: 0,
  }

  it('appends new tab on first visit and updates query params on revisit', () => {
    const opened = syncRouteToTabs([tabA], {
      key: '/audit-logs',
      title: 'Audit Logs',
      search: '?action=CREATE',
    })
    expect(opened).toHaveLength(2)
    expect(opened[1]).toMatchObject({
      key: '/audit-logs',
      title: 'Audit Logs',
      search: '?action=CREATE',
      refreshKey: 0,
    })

    const unchanged = syncRouteToTabs(opened, {
      key: '/audit-logs',
      title: 'Audit Logs',
      search: '?action=CREATE',
    })
    expect(unchanged).toBe(opened)

    const updated = syncRouteToTabs(opened, {
      key: '/policies',
      title: 'Policies',
      search: '?keyword=50M',
    })
    expect(updated).toHaveLength(2)
    expect(updated[0].search).toBe('?keyword=50M')
    expect(buildTabHref(updated[0])).toBe('/policies?keyword=50M')
  })

  it('closes active tab and activates right neighbor or left neighbor', () => {
    const closeMiddle = closeWorkspaceTab(
      [tabA, tabB, tabC],
      tabB.key,
      tabB.key,
    )
    expect(closeMiddle.tabs.map((t) => t.key)).toEqual([tabA.key, tabC.key])
    expect(closeMiddle.nextActiveKey).toBe(tabC.key)

    const closeLast = closeWorkspaceTab([tabA, tabB], tabB.key, tabB.key)
    expect(closeLast.tabs.map((t) => t.key)).toEqual([tabA.key])
    expect(closeLast.nextActiveKey).toBe(tabA.key)

    const closeInactive = closeWorkspaceTab(
      [tabA, tabB, tabC],
      tabA.key,
      tabC.key,
    )
    expect(closeInactive.tabs.map((t) => t.key)).toEqual([tabA.key, tabB.key])
    expect(closeInactive.nextActiveKey).toBe(tabA.key)

    const refuseLastTab = closeWorkspaceTab([tabA], tabA.key, tabA.key)
    expect(refuseLastTab.tabs).toHaveLength(1)
    expect(refuseLastTab.nextActiveKey).toBe(tabA.key)
  })

  it('supports closing other, right, and all tabs', () => {
    const onlyB = closeOtherWorkspaceTabs([tabA, tabB, tabC], tabB.key)
    expect(onlyB.tabs.map((t) => t.key)).toEqual([tabB.key])
    expect(onlyB.nextActiveKey).toBe(tabB.key)

    const keepLeft = closeRightWorkspaceTabs(
      [tabA, tabB, tabC],
      tabA.key,
      tabC.key,
    )
    expect(keepLeft.tabs.map((t) => t.key)).toEqual([tabA.key])
    expect(keepLeft.nextActiveKey).toBe(tabA.key)

    const resetHome = closeAllWorkspaceTabs([tabB, tabC], {
      key: '/policies',
      title: 'Policies',
    })
    expect(resetHome.tabs.map((t) => t.key)).toEqual(['/policies'])
    expect(resetHome.nextActiveKey).toBe('/policies')

    const keepExistingHome = closeAllWorkspaceTabs([tabA, tabB], {
      key: '/policies',
      title: 'Policies',
    })
    expect(keepExistingHome.tabs).toEqual([tabA])
  })

  it('increments refreshKey for target tab only', () => {
    const refreshed = refreshWorkspaceTab([tabA, tabB], tabB.key)
    expect(refreshed[0].refreshKey).toBe(0)
    expect(refreshed[1].refreshKey).toBe(1)
  })
})
