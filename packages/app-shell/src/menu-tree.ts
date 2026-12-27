import type { ReactNode } from 'react'
import type { MenuItemContract } from '@keybridge/auth-client'

export type NavMenuNode = MenuItemContract

export interface ShellMenuItem {
  key: string
  label: ReactNode
  children?: ShellMenuItem[]
}

export function filterMenuTreeByPermissions(
  nodes: readonly NavMenuNode[],
  permissions: readonly string[],
): NavMenuNode[] {
  const granted = new Set(permissions)
  const result: NavMenuNode[] = []
  for (const node of nodes) {
    if (node.children && node.children.length > 0) {
      const visibleChildren = filterMenuTreeByPermissions(
        node.children,
        permissions,
      )
      if (visibleChildren.length > 0) {
        result.push({ ...node, children: visibleChildren })
      }
    } else if (!node.permission || granted.has(node.permission)) {
      result.push(node)
    }
  }
  return result
}

export function buildShellMenuItems(
  nodes: readonly NavMenuNode[],
  renderLeafLabel: (node: NavMenuNode) => ReactNode,
): ShellMenuItem[] {
  const result: ShellMenuItem[] = []
  for (const node of nodes) {
    const childItems =
      node.children && node.children.length > 0
        ? buildShellMenuItems(node.children, renderLeafLabel)
        : []
    if (childItems.length > 0) {
      result.push({
        key: node.id,
        label: node.title,
        children: childItems,
      })
    } else if (node.path) {
      result.push({
        key: node.path,
        label: renderLeafLabel(node),
      })
    }
  }
  return result
}

export function findAncestorKeys(
  items: readonly ShellMenuItem[],
  selectedKey: string,
  trail: string[] = [],
): string[] {
  for (const item of items) {
    if (item.key === selectedKey) {
      return trail
    }
    if (item.children && item.children.length > 0) {
      const found = findAncestorKeys(item.children, selectedKey, [
        ...trail,
        item.key,
      ])
      if (found.length > 0) {
        return found
      }
      if (item.children.some((child) => child.key === selectedKey)) {
        return [...trail, item.key]
      }
    }
  }
  return []
}

export function findFirstSpaPath(
  nodes: readonly NavMenuNode[],
  fallback: string,
  isExternal?: (node: NavMenuNode) => boolean,
): string {
  for (const node of nodes) {
    if (node.children && node.children.length > 0) {
      const nested = findFirstSpaPath(node.children, '', isExternal)
      if (nested) return nested
    } else if (node.path && node.path.startsWith('/')) {
      const external = isExternal ? isExternal(node) : Boolean(node.external)
      if (!external) return node.path
    }
  }
  return fallback
}

export function findMenuTitleByPath(
  nodes: readonly NavMenuNode[],
  path: string,
): string | undefined {
  for (const node of nodes) {
    if (node.children && node.children.length > 0) {
      const nested = findMenuTitleByPath(node.children, path)
      if (nested) return nested
    } else if (node.path === path) {
      return node.title
    }
  }
  return undefined
}
