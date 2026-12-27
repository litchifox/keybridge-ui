import {
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Button, Dropdown, Tabs, type MenuProps } from 'antd'
import { NavigationType, UNSAFE_LocationContext } from 'react-router'
import { LoadingPage } from './StatusPages'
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
import styles from './WorkspaceTabs.module.css'

export interface UseWorkspaceTabsOptions {
  enabled: boolean
  pathname: string
  search: string
  hash: string
  homePath: string
  isTabRoute: (pathname: string) => boolean
  resolveTitle: (pathname: string) => string
  onNavigate: (to: string, options?: { replace?: boolean }) => void
  onRefresh?: (key: string) => void
}

export interface WorkspaceTabsController {
  tabs: WorkspaceTab[]
  activeKey: string
  isCurrentTabRoute: boolean
  selectTab: (key: string) => void
  closeTab: (targetKey: string) => void
  closeOthers: (keepKey?: string) => void
  closeRight: (anchorKey?: string) => void
  closeAll: () => void
  refreshTab: (targetKey?: string) => void
  getTabHref: (pathname: string) => string
}

export function useWorkspaceTabsController({
  enabled,
  pathname,
  search,
  hash,
  homePath,
  isTabRoute,
  resolveTitle,
  onNavigate,
  onRefresh,
}: UseWorkspaceTabsOptions): WorkspaceTabsController {
  const [tabs, setTabs] = useState<WorkspaceTab[]>([])
  const lastSyncedUrlRef = useRef<string | null>(null)
  const currentUrl = `${pathname}${search}${hash}`
  const isCurrentTabRoute = enabled && isTabRoute(pathname)

  useEffect(() => {
    if (!enabled || !isTabRoute(pathname)) return
    if (lastSyncedUrlRef.current === currentUrl) return
    lastSyncedUrlRef.current = currentUrl
    const title = resolveTitle(pathname)
    setTabs((prev) =>
      syncRouteToTabs(prev, { key: pathname, title, search, hash }),
    )
  }, [enabled, pathname, search, hash, currentUrl, isTabRoute, resolveTitle])

  const displayTabs = useMemo<WorkspaceTab[]>(() => {
    if (tabs.length > 0) return tabs
    if (!isCurrentTabRoute) return []
    return [
      {
        key: pathname,
        title: resolveTitle(pathname),
        search,
        hash,
        refreshKey: 0,
      },
    ]
  }, [tabs, isCurrentTabRoute, pathname, resolveTitle, search, hash])

  const activeKey = isCurrentTabRoute ? pathname : (displayTabs[0]?.key ?? '')

  const getTabHref = useCallback(
    (targetPath: string) => {
      const existing = displayTabs.find((t) => t.key === targetPath)
      return existing ? buildTabHref(existing) : targetPath
    },
    [displayTabs],
  )

  const selectTab = useCallback(
    (key: string) => {
      const target = displayTabs.find((t) => t.key === key)
      onNavigate(target ? buildTabHref(target) : key)
    },
    [displayTabs, onNavigate],
  )

  const closeTab = useCallback(
    (targetKey: string) => {
      const result = closeWorkspaceTab(displayTabs, activeKey, targetKey)
      setTabs(result.tabs)
      if (result.nextActiveKey && result.nextActiveKey !== activeKey) {
        const nextTab = result.tabs.find((t) => t.key === result.nextActiveKey)
        onNavigate(nextTab ? buildTabHref(nextTab) : result.nextActiveKey, {
          replace: true,
        })
      }
    },
    [displayTabs, activeKey, onNavigate],
  )

  const closeOthers = useCallback(
    (keepKey?: string) => {
      const targetKey = keepKey ?? activeKey
      if (!targetKey) return
      const result = closeOtherWorkspaceTabs(displayTabs, targetKey)
      setTabs(result.tabs)
      if (result.nextActiveKey && result.nextActiveKey !== activeKey) {
        const nextTab = result.tabs.find((t) => t.key === result.nextActiveKey)
        onNavigate(nextTab ? buildTabHref(nextTab) : result.nextActiveKey, {
          replace: true,
        })
      }
    },
    [displayTabs, activeKey, onNavigate],
  )

  const closeRight = useCallback(
    (anchorKey?: string) => {
      const targetKey = anchorKey ?? activeKey
      if (!targetKey) return
      const result = closeRightWorkspaceTabs(displayTabs, targetKey, activeKey)
      setTabs(result.tabs)
      if (result.nextActiveKey && result.nextActiveKey !== activeKey) {
        const nextTab = result.tabs.find((t) => t.key === result.nextActiveKey)
        onNavigate(nextTab ? buildTabHref(nextTab) : result.nextActiveKey, {
          replace: true,
        })
      }
    },
    [displayTabs, activeKey, onNavigate],
  )

  const closeAll = useCallback(() => {
    const result = closeAllWorkspaceTabs(displayTabs, {
      key: homePath,
      title: resolveTitle(homePath),
    })
    setTabs(result.tabs)
    if (result.nextActiveKey && result.nextActiveKey !== activeKey) {
      const nextTab = result.tabs.find((t) => t.key === result.nextActiveKey)
      onNavigate(nextTab ? buildTabHref(nextTab) : result.nextActiveKey, {
        replace: true,
      })
    }
  }, [displayTabs, homePath, resolveTitle, activeKey, onNavigate])

  const refreshTab = useCallback(
    (targetKey?: string) => {
      const key = targetKey ?? activeKey
      if (!key) return
      setTabs((prev) =>
        refreshWorkspaceTab(prev.length > 0 ? prev : displayTabs, key),
      )
      onRefresh?.(key)
    },
    [activeKey, displayTabs, onRefresh],
  )

  return {
    tabs: displayTabs,
    activeKey,
    isCurrentTabRoute,
    selectTab,
    closeTab,
    closeOthers,
    closeRight,
    closeAll,
    refreshTab,
    getTabHref,
  }
}

export function WorkspaceTabs({
  tabs,
  activeKey,
  onSelect,
  onClose,
  onRefresh,
  onCloseOthers,
  onCloseRight,
  onCloseAll,
}: {
  tabs: readonly WorkspaceTab[]
  activeKey: string
  onSelect: (key: string) => void
  onClose: (key: string) => void
  onRefresh: (key: string) => void
  onCloseOthers: (key: string) => void
  onCloseRight: (key: string) => void
  onCloseAll: () => void
}) {
  if (tabs.length === 0) return null

  const canCloseAny = tabs.length > 1

  const buildMenu = (targetKey: string): MenuProps['items'] => {
    const index = tabs.findIndex((t) => t.key === targetKey)
    const hasRight = index !== -1 && index < tabs.length - 1
    return [
      {
        key: 'refresh',
        label: '刷新当前页',
        onClick: () => onRefresh(targetKey),
      },
      { type: 'divider' },
      {
        key: 'close',
        label: '关闭当前页',
        disabled: !canCloseAny,
        onClick: () => onClose(targetKey),
      },
      {
        key: 'closeOthers',
        label: '关闭其他页签',
        disabled: !canCloseAny,
        onClick: () => onCloseOthers(targetKey),
      },
      {
        key: 'closeRight',
        label: '关闭右侧页签',
        disabled: !hasRight,
        onClick: () => onCloseRight(targetKey),
      },
      {
        key: 'closeAll',
        label: '关闭全部页签',
        disabled: !canCloseAny,
        onClick: () => onCloseAll(),
      },
    ]
  }

  return (
    <div className={styles.bar}>
      <Tabs
        type="editable-card"
        hideAdd
        size="small"
        className={styles.tabs}
        activeKey={activeKey}
        onChange={onSelect}
        onEdit={(targetKey, action) => {
          if (action === 'remove' && typeof targetKey === 'string') {
            onClose(targetKey)
          }
        }}
        items={tabs.map((tab) => {
          const isActive = tab.key === activeKey
          return {
            key: tab.key,
            closable: canCloseAny,
            label: (
              <Dropdown
                trigger={['contextMenu']}
                menu={{ items: buildMenu(tab.key) }}
              >
                <span className={styles.tabLabel}>
                  {isActive && <span className={styles.activeDot} />}
                  <span>{tab.title}</span>
                </span>
              </Dropdown>
            ),
          }
        })}
        tabBarExtraContent={
          <Dropdown trigger={['click']} menu={{ items: buildMenu(activeKey) }}>
            <Button size="small" type="text">
              页签操作 ▾
            </Button>
          </Dropdown>
        }
      />
    </div>
  )
}

const IsolatedTabPane = memo(function IsolatedTabPane({
  pathname,
  search,
  hash,
  refreshKey,
  renderPane,
  fallback,
}: {
  pathname: string
  search: string
  hash: string
  refreshKey: number
  renderPane: (pathname: string) => ReactNode
  fallback: ReactNode
}) {
  const locationContextValue = useMemo(
    () => ({
      location: {
        pathname,
        search,
        hash,
        state: null,
        key: `${pathname}:${refreshKey}`,
      },
      navigationType: NavigationType.Push,
    }),
    [pathname, search, hash, refreshKey],
  )

  return (
    <UNSAFE_LocationContext.Provider value={locationContextValue}>
      <Suspense fallback={fallback}>{renderPane(pathname)}</Suspense>
    </UNSAFE_LocationContext.Provider>
  )
})

/**
 * Keep-alive tab pane container with per-tab React Router LocationContext isolation.
 * Inactive tabs stay mounted with their own pinned location so `useSearchParams()`
 * and local component state never cross-talk across tabs.
 */
export function WorkspaceTabPanes({
  tabs,
  activeKey,
  renderPane,
  fallback = <LoadingPage />,
}: {
  tabs: readonly WorkspaceTab[]
  activeKey: string
  renderPane: (pathname: string) => ReactNode
  fallback?: ReactNode
}) {
  return (
    <>
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey
        return (
          <div
            key={`${tab.key}:${tab.refreshKey}`}
            className={isActive ? styles.paneVisible : styles.paneHidden}
            aria-hidden={!isActive}
          >
            <IsolatedTabPane
              pathname={tab.key}
              search={tab.search}
              hash={tab.hash}
              refreshKey={tab.refreshKey}
              renderPane={renderPane}
              fallback={fallback}
            />
          </div>
        )
      })}
    </>
  )
}
