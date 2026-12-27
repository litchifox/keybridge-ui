export { AppShell } from './AppShell'
export { AuthCallbackPage } from './AuthCallbackPage'
export { ShellProvider, type ShellThemeConfig } from './ShellProvider'
export { ErrorPage, LoadingPage, PageContainer } from './StatusPages'
export {
  buildShellMenuItems,
  filterMenuTreeByPermissions,
  findAncestorKeys,
  findFirstSpaPath,
  findMenuTitleByPath,
  type NavMenuNode,
  type ShellMenuItem,
} from './menu-tree'
export {
  buildTabHref,
  closeAllWorkspaceTabs,
  closeOtherWorkspaceTabs,
  closeRightWorkspaceTabs,
  closeWorkspaceTab,
  refreshWorkspaceTab,
  syncRouteToTabs,
  type TabMutationResult,
  type TabRouteInput,
  type WorkspaceTab,
} from './tab-state'
export {
  useWorkspaceTabsController,
  WorkspaceTabPanes,
  WorkspaceTabs,
  type UseWorkspaceTabsOptions,
  type WorkspaceTabsController,
} from './WorkspaceTabs'
