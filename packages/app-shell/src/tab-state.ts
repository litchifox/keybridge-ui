export interface WorkspaceTab {
  key: string
  title: string
  search: string
  hash: string
  refreshKey: number
}

export interface TabRouteInput {
  key: string
  title: string
  search?: string
  hash?: string
}

export interface TabMutationResult {
  tabs: WorkspaceTab[]
  nextActiveKey: string
}

export function buildTabHref(
  tab: Pick<WorkspaceTab, 'key' | 'search' | 'hash'>,
): string {
  return `${tab.key}${tab.search}${tab.hash}`
}

export function syncRouteToTabs(
  tabs: readonly WorkspaceTab[],
  route: TabRouteInput,
): WorkspaceTab[] {
  const search = route.search ?? ''
  const hash = route.hash ?? ''
  const existingIndex = tabs.findIndex((t) => t.key === route.key)

  if (existingIndex === -1) {
    return [
      ...tabs,
      {
        key: route.key,
        title: route.title,
        search,
        hash,
        refreshKey: 0,
      },
    ]
  }

  const current = tabs[existingIndex]
  if (
    current.title === route.title &&
    current.search === search &&
    current.hash === hash
  ) {
    return tabs as WorkspaceTab[]
  }

  const next = tabs.slice()
  next[existingIndex] = {
    ...current,
    title: route.title,
    search,
    hash,
  }
  return next
}

export function closeWorkspaceTab(
  tabs: readonly WorkspaceTab[],
  activeKey: string,
  targetKey: string,
): TabMutationResult {
  if (tabs.length <= 1) {
    return { tabs: tabs as WorkspaceTab[], nextActiveKey: activeKey }
  }

  const index = tabs.findIndex((t) => t.key === targetKey)
  if (index === -1) {
    return { tabs: tabs as WorkspaceTab[], nextActiveKey: activeKey }
  }

  const nextTabs = tabs.filter((t) => t.key !== targetKey)
  if (targetKey !== activeKey) {
    return { tabs: nextTabs, nextActiveKey: activeKey }
  }

  const fallbackIndex = Math.min(index, nextTabs.length - 1)
  return {
    tabs: nextTabs,
    nextActiveKey: nextTabs[fallbackIndex].key,
  }
}

export function closeOtherWorkspaceTabs(
  tabs: readonly WorkspaceTab[],
  keepKey: string,
): TabMutationResult {
  const target = tabs.find((t) => t.key === keepKey)
  if (!target) {
    const first = tabs[0]
    return {
      tabs: first ? [first] : [],
      nextActiveKey: first?.key ?? keepKey,
    }
  }
  return {
    tabs: [target],
    nextActiveKey: target.key,
  }
}

export function closeRightWorkspaceTabs(
  tabs: readonly WorkspaceTab[],
  anchorKey: string,
  activeKey: string,
): TabMutationResult {
  const index = tabs.findIndex((t) => t.key === anchorKey)
  if (index === -1 || index === tabs.length - 1) {
    return { tabs: tabs as WorkspaceTab[], nextActiveKey: activeKey }
  }
  const nextTabs = tabs.slice(0, index + 1)
  const stillOpen = nextTabs.some((t) => t.key === activeKey)
  return {
    tabs: nextTabs,
    nextActiveKey: stillOpen ? activeKey : anchorKey,
  }
}

export function closeAllWorkspaceTabs(
  tabs: readonly WorkspaceTab[],
  home: { key: string; title: string },
): TabMutationResult {
  const existingHome = tabs.find((t) => t.key === home.key)
  if (existingHome) {
    return {
      tabs: [existingHome],
      nextActiveKey: existingHome.key,
    }
  }
  return {
    tabs: [
      {
        key: home.key,
        title: home.title,
        search: '',
        hash: '',
        refreshKey: 0,
      },
    ],
    nextActiveKey: home.key,
  }
}

export function refreshWorkspaceTab(
  tabs: readonly WorkspaceTab[],
  targetKey: string,
): WorkspaceTab[] {
  const index = tabs.findIndex((t) => t.key === targetKey)
  if (index === -1) return tabs as WorkspaceTab[]
  const next = tabs.slice()
  next[index] = {
    ...next[index],
    refreshKey: next[index].refreshKey + 1,
  }
  return next
}
