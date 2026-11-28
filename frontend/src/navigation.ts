/** Sidebar information architecture, shared by the sidebar and the command palette. */

export type NavLeaf = { to: string; key: string; icon: string; perm?: string };
export type NavGroup = { key: string; icon: string; children: NavLeaf[] };

/** Group icons use container-style glyphs so they never repeat a page icon. */
export const navTree: NavGroup[] = [
  {
    key: 'nav.overviewGroup', icon: 'layers', children: [
      { to: '/', key: 'nav.dashboard', icon: 'dashboard' },
      { to: '/my-work', key: 'nav.myWork', icon: 'work' }
    ]
  },
  {
    key: 'nav.itemGroup', icon: 'folder', children: [
      { to: '/items', key: 'nav.items', icon: 'list', perm: 'item:read' },
      { to: '/calendar', key: 'nav.calendar', icon: 'calendar', perm: 'item:read' },
      { to: '/archive', key: 'nav.archive', icon: 'archive', perm: 'item:read' },
      { to: '/categories', key: 'nav.categories', icon: 'tags', perm: 'item:read' }
    ]
  },
  {
    key: 'nav.recurringGroup', icon: 'loop', children: [
      { to: '/recurring', key: 'nav.recurring', icon: 'recurring', perm: 'recurrence:read' }
    ]
  },
  {
    key: 'nav.reminderGroup', icon: 'siren', children: [
      { to: '/notifications', key: 'nav.notifications', icon: 'bell' },
      { to: '/reminder-rules', key: 'nav.reminderRules', icon: 'settings', perm: 'reminder:read' },
      { to: '/reminder-plans', key: 'nav.reminderPlans', icon: 'clock', perm: 'reminder:read' },
      { to: '/reminder-logs', key: 'nav.reminderLogs', icon: 'file', perm: 'reminder:read' }
    ]
  },
  {
    key: 'nav.org', icon: 'building', children: [
      { to: '/users', key: 'nav.users', icon: 'users', perm: 'user:read' },
      { to: '/departments', key: 'nav.departments', icon: 'departments', perm: 'department:read' },
      { to: '/members', key: 'nav.members', icon: 'members', perm: 'member:read' },
      { to: '/roles', key: 'nav.roles', icon: 'roles', perm: 'role:read' },
      { to: '/handovers', key: 'nav.handovers', icon: 'handovers', perm: 'handover:read' }
    ]
  },
  {
    key: 'nav.data', icon: 'database', children: [
      { to: '/reports', key: 'nav.reports', icon: 'chart', perm: 'report:read' },
      { to: '/import', key: 'nav.import', icon: 'import', perm: 'import:create' },
      { to: '/export', key: 'nav.export', icon: 'export', perm: 'export:read' },
      { to: '/locations', key: 'nav.locations', icon: 'departments', perm: 'location:read' },
      { to: '/contacts', key: 'nav.contacts', icon: 'users', perm: 'contact:read' }
    ]
  },
  {
    key: 'nav.baseGroup', icon: 'wrench', children: [
      { to: '/files', key: 'nav.files', icon: 'archive', perm: 'attachment:read' }
    ]
  },
  {
    key: 'nav.settingsGroup', icon: 'settings', children: [
      { to: '/account', key: 'nav.myAccount', icon: 'account' },
      { to: '/settings', key: 'nav.settings', icon: 'settings', perm: 'workspace:read' },
      { to: '/security', key: 'nav.security', icon: 'shield', perm: 'security:read' },
      { to: '/mail-settings', key: 'nav.mailSettings', icon: 'globe', perm: 'security:read' },
      { to: '/mail-templates', key: 'nav.mailTemplates', icon: 'file', perm: 'security:read' }
    ]
  },
  {
    key: 'nav.adminGroup', icon: 'shield', children: [
      { to: '/audit-logs', key: 'nav.auditLogs', icon: 'file', perm: 'audit:read' },
      { to: '/extensions', key: 'nav.extensions', icon: 'clock', perm: 'extension:read' },
      { to: '/about', key: 'nav.about', icon: 'file' }
    ]
  }
];

/**
 * Mobile tabs follow the FSD mapping: dashboard / items / notifications / me, where "me" gathers
 * my work, account settings and the language switch.
 */
export const bottomNav: NavLeaf[] = [
  { to: '/', key: 'nav.dashboard', icon: 'dashboard' },
  { to: '/items', key: 'nav.items', icon: 'items', perm: 'item:read' },
  { to: '/notifications', key: 'nav.notifications', icon: 'bell' },
  { to: '/account', key: 'nav.myAccount', icon: 'account' }
];
