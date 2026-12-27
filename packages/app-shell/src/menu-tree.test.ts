import { describe, expect, it } from 'vitest'
import {
  buildShellMenuItems,
  filterMenuTreeByPermissions,
  findAncestorKeys,
  findFirstSpaPath,
  findMenuTitleByPath,
  type NavMenuNode,
} from './menu-tree'

describe('multi-level menu tree helpers', () => {
  const tree: NavMenuNode[] = [
    {
      id: 'dir-workspace',
      title: 'Workspace',
      children: [
        { id: 'overview', title: 'Overview', path: '/overview' },
        { id: 'policies', title: 'Policies', path: '/policies' },
      ],
    },
    {
      id: 'dir-governance',
      title: 'Governance',
      children: [
        {
          id: 'dir-observability',
          title: 'Observability',
          children: [
            { id: 'audit-logs', title: 'Audit Logs', path: '/audit-logs' },
          ],
        },
      ],
    },
    {
      id: 'dir-empty',
      title: 'Empty Group',
      children: [],
    },
  ]

  it('builds nested ShellMenuItems and skips empty directories', () => {
    const items = buildShellMenuItems(tree, (node) => node.title)
    expect(items).toHaveLength(2)
    expect(items[0].key).toBe('dir-workspace')
    expect(items[0].children?.map((c) => c.key)).toEqual([
      '/overview',
      '/policies',
    ])
    expect(items[1].children?.[0].key).toBe('dir-observability')
    expect(items[1].children?.[0].children?.[0].key).toBe('/audit-logs')
  })

  it('finds all ancestor directory keys for 2-level and 3-level routes', () => {
    const items = buildShellMenuItems(tree, (node) => node.title)
    expect(findAncestorKeys(items, '/policies')).toEqual(['dir-workspace'])
    expect(findAncestorKeys(items, '/audit-logs')).toEqual([
      'dir-governance',
      'dir-observability',
    ])
    expect(findAncestorKeys(items, '/unknown')).toEqual([])
  })

  it('resolves first non-external SPA leaf path recursively', () => {
    expect(findFirstSpaPath(tree, '/fallback')).toBe('/overview')
    expect(
      findFirstSpaPath(
        [
          {
            id: 'd1',
            title: 'Mixed Group',
            children: [
              {
                id: 'legacy',
                title: 'Legacy Page',
                path: '/legacy/policies',
                external: true,
              },
              {
                id: 'new',
                title: 'Modern Page',
                path: '/policies',
                external: false,
              },
            ],
          },
        ],
        '/fallback',
      ),
    ).toBe('/policies')
  })

  it('filters static menu tree by permissions and prunes empty directories', () => {
    const gatedTree: NavMenuNode[] = [
      {
        id: 'dir-governance',
        title: 'Governance',
        children: [
          {
            id: 'policies',
            title: 'Policies',
            path: '/policies',
            permission: 'policies:read',
          },
          {
            id: 'audit',
            title: 'Audit Logs',
            path: '/audit-logs',
            permission: 'audit:read',
          },
        ],
      },
      {
        id: 'dir-admin',
        title: 'Admin Only',
        children: [
          {
            id: 'settings',
            title: 'Settings',
            path: '/settings',
            permission: 'admin:manage',
          },
        ],
      },
    ]

    const filtered = filterMenuTreeByPermissions(gatedTree, ['policies:read'])
    expect(filtered).toHaveLength(1)
    expect(filtered[0].id).toBe('dir-governance')
    expect(filtered[0].children?.map((c) => c.id)).toEqual(['policies'])
  })

  it('finds leaf menu title by route path across nested levels', () => {
    expect(findMenuTitleByPath(tree, '/policies')).toBe('Policies')
    expect(findMenuTitleByPath(tree, '/audit-logs')).toBe('Audit Logs')
    expect(findMenuTitleByPath(tree, '/missing')).toBeUndefined()
  })
})
