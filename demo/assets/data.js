(function () {
  var D = {};

  D.workspaces = [
    { id: 1, name: 'Northwind Ops', timezone: 'America/New_York', locale: 'en', dateFormat: 'MM/DD/YYYY', weekStart: 'MONDAY', mode: 'MULTI_DEPT' },
    { id: 2, name: '示例团队', timezone: 'Asia/Shanghai', locale: 'zh-CN', dateFormat: 'YYYY-MM-DD', weekStart: 'MONDAY', mode: 'SINGLE_DEPT' }
  ];

  D.departments = [
    { id: 'd1', name: 'General', code: 'GEN', manager: 'Ava Chen', defaultReviewer: 'Ava Chen', members: 1, items: 0, status: 'ACTIVE' },
    { id: 'd2', name: 'Admin', code: 'ADM', manager: 'Ava Chen', defaultReviewer: 'Ava Chen', members: 3, items: 8, status: 'ACTIVE' },
    { id: 'd3', name: 'HR', code: 'HR', manager: 'Mia Rodriguez', defaultReviewer: 'Mia Rodriguez', members: 4, items: 12, status: 'ACTIVE' },
    { id: 'd4', name: 'IT', code: 'IT', manager: 'Liam Foster', defaultReviewer: 'Liam Foster', members: 5, items: 14, status: 'ACTIVE' },
    { id: 'd5', name: 'Procurement', code: 'PRC', manager: 'Noah Weber', defaultReviewer: 'Ava Chen', members: 3, items: 5, status: 'ACTIVE' },
    { id: 'd6', name: 'Legacy', code: 'OLD', manager: '—', defaultReviewer: '—', members: 0, items: 0, status: 'ARCHIVED' }
  ];

  D.users = [
    { id: 'u1', name: 'Ava Chen', email: 'ava.chen@example.com', status: 'ACTIVE', locale: 'en', role: 'WORKSPACE_ADMIN', dept: 'Admin', activeItems: 2, lastLogin: '2026-11-10T08:12:00Z', created: '2026-01-12T09:00:00Z' },
    { id: 'u2', name: 'Liam Foster', email: 'liam.foster@example.com', status: 'ACTIVE', locale: 'en', role: 'DEPT_MANAGER', dept: 'IT', activeItems: 4, lastLogin: '2026-11-10T07:40:00Z', created: '2026-01-15T09:00:00Z' },
    { id: 'u3', name: 'Mia Rodriguez', email: 'mia.rodriguez@example.com', status: 'ACTIVE', locale: 'en', role: 'DEPT_MANAGER', dept: 'HR', activeItems: 3, lastLogin: '2026-11-09T16:20:00Z', created: '2026-02-03T09:00:00Z' },
    { id: 'u4', name: 'Noah Weber', email: 'noah.weber@example.com', status: 'ACTIVE', locale: 'en', role: 'MEMBER', dept: 'Procurement', activeItems: 3, lastLogin: '2026-11-08T09:05:00Z', created: '2026-03-21T09:00:00Z' },
    { id: 'u5', name: 'Zoe Lin', email: 'zoe.lin@example.com', status: 'LOCKED', locale: 'zh-CN', role: 'MEMBER', dept: 'HR', activeItems: 2, lastLogin: '2026-11-07T11:30:00Z', created: '2026-04-02T09:00:00Z' },
    { id: 'u6', name: 'Ethan Park', email: 'ethan.park@example.com', status: 'INVITED', locale: 'en', role: 'VIEWER', dept: 'IT', activeItems: 0, lastLogin: null, created: '2026-11-09T10:00:00Z' },
    { id: 'u7', name: 'Sofia Braun', email: 'sofia.braun@example.com', status: 'DISABLED', locale: 'en', role: 'MEMBER', dept: 'Admin', activeItems: 0, lastLogin: '2026-10-20T10:00:00Z', created: '2026-05-11T09:00:00Z' }
  ];

  D.roles = [
    { key: 'WORKSPACE_ADMIN', name: { en: 'Workspace Admin', zh: '工作空间管理员' }, scope: 'WORKSPACE', desc: { en: 'Full access to all items, members, settings and exports.', zh: '可访问全部事项、成员、设置与导出。' }, members: 1, system: true, exportAllowed: true },
    { key: 'DEPT_MANAGER', name: { en: 'Department Manager', zh: '部门负责人' }, scope: 'DEPARTMENT', desc: { en: 'Manage items, members and approvals in own department.', zh: '管理本部门事项、成员与审批。' }, members: 2, system: true, exportAllowed: true },
    { key: 'MEMBER', name: { en: 'Member', zh: '成员' }, scope: 'SELF', desc: { en: 'Work on assigned items, upload evidence, request extensions.', zh: '处理分配给自己的事项、上传凭证、申请延期。' }, members: 3, system: true, exportAllowed: false },
    { key: 'VIEWER', name: { en: 'Viewer', zh: '只读成员' }, scope: 'GRANTED', desc: { en: 'Read-only access to granted items; export controlled by Admin.', zh: '只读查看被授权事项；导出由管理员控制。' }, members: 1, system: true, exportAllowed: false }
  ];

  D.permissionRows = [
    { fn: 'FS-01', label: { en: 'User management', zh: '用户管理' }, admin: 'CRUDX', manager: 'R', member: '—', viewer: '—' },
    { fn: 'FS-02', label: { en: 'Department management', zh: '部门管理' }, admin: 'CRUD', manager: 'R', member: 'R', viewer: 'R' },
    { fn: 'FS-03', label: { en: 'Roles & permissions', zh: '角色与权限' }, admin: 'RU', manager: 'R', member: '—', viewer: '—' },
    { fn: 'FS-04', label: { en: 'Member management', zh: '成员管理' }, admin: 'CRUD', manager: 'CRU', member: '—', viewer: '—' },
    { fn: 'FS-05', label: { en: 'Workspace settings', zh: '工作空间设置' }, admin: 'CRU', manager: 'R', member: 'R', viewer: 'R' },
    { fn: 'FS-06', label: { en: 'Security settings', zh: '安全设置' }, admin: 'RU', manager: '—', member: '—', viewer: '—' },
    { fn: 'FS-07', label: { en: 'Audit log', zh: '审计日志' }, admin: 'RX', manager: 'R', member: '—', viewer: '—' },
    { fn: 'FS-08/09', label: { en: 'Items: list & create', zh: '事项列表与新建' }, admin: 'CRUDX', manager: 'CRUD', member: 'CRU', viewer: 'R' },
    { fn: 'FS-10', label: { en: 'Processing & approval', zh: '处理与确认' }, admin: 'CRUD+A', manager: 'CRUD+A', member: 'CRU', viewer: 'R' },
    { fn: 'FS-15/16', label: { en: 'Reminder rules & logs', zh: '提醒规则与日志' }, admin: 'CRUDX', manager: 'CRU', member: 'R', viewer: '—' },
    { fn: 'FS-21', label: { en: 'Responsibility handover', zh: '责任移交' }, admin: 'CRU', manager: 'CRU', member: '—', viewer: '—' },
    { fn: 'FS-24/25', label: { en: 'CSV import & export', zh: 'CSV 导入导出' }, admin: 'CRU/X', manager: 'CRU/X', member: 'X', viewer: 'X*' }
  ];

  D.categories = [
    { id: 'c1', name: { en: 'Contract Renewal', zh: '合同续约' }, color: '#6366f1' },
    { id: 'c2', name: { en: 'License / Permit', zh: '证照许可' }, color: '#0891b2' },
    { id: 'c3', name: { en: 'Certification', zh: '资质证书' }, color: '#7c3aed' },
    { id: 'c4', name: { en: 'Inspection', zh: '巡检检查' }, color: '#059669' },
    { id: 'c5', name: { en: 'Insurance', zh: '保险' }, color: '#d97706' },
    { id: 'c6', name: { en: 'Other', zh: '其他' }, color: '#64748b' }
  ];

  D.templates = [
    { id: 't1', name: { en: 'Contract Renewal', zh: '合同续约' }, rrule: 'YEARLY', owner: 'Noah Weber', next: '2027-01-01', status: 'ACTIVE', evidence: true, desc: { en: 'Set expiry date and notice period; action deadline is calculated automatically.', zh: '填写到期日与提前通知期限，自动推算行动截止日。' } },
    { id: 't2', name: { en: 'License / Permit Expiry', zh: '证照到期' }, rrule: 'YEARLY', owner: 'Ava Chen', next: '2027-01-20', status: 'ACTIVE', evidence: true, desc: { en: 'Track licence validity and upload the renewed document.', zh: '跟踪证照有效期并上传换证文件。' } },
    { id: 't3', name: { en: 'Employee Certification', zh: '员工资质证书' }, rrule: 'YEARLY', owner: 'Mia Rodriguez', next: '2027-02-15', status: 'ACTIVE', evidence: true, desc: { en: 'One item per person, with predecessor / successor link.', zh: '每人一条事项，支持前后期延续关系。' } },
    { id: 't4', name: { en: 'Equipment Inspection', zh: '设备巡检' }, rrule: 'MONTHLY', owner: 'Liam Foster', next: '2026-12-25', status: 'ACTIVE', evidence: true, desc: { en: 'Rolling 1–2 instances; evidence upload required.', zh: '滚动生成 1–2 期，必须上传检查记录。' } },
    { id: 't5', name: { en: 'Recurring Duty', zh: '周期性责任' }, rrule: 'MONTHLY', owner: 'Liam Foster', next: '2026-12-25', status: 'ACTIVE', evidence: true, desc: { en: 'Monthly Database Backup Verification.', zh: '月度数据库备份核查。' } },
    { id: 't6', name: { en: 'Custom', zh: '自定义' }, rrule: 'NONE', owner: '—', next: '—', status: 'ACTIVE', evidence: false, desc: { en: 'Blank form with all five sections.', zh: '空白表单，包含全部分区。' } }
  ];

  D.items = [
    { id: 'i1', no: 'DT-1001', title: { en: 'Office Software Service Contract Renewal', zh: '办公软件服务合同续约' }, category: 'c1', dept: 'Procurement', owner: 'Noah Weber', backup: 'Ava Chen', reviewer: 'Ava Chen', status: 'IN_PROGRESS', risk: 'DUE_SOON', validFrom: '2026-04-01', expiry: '2027-04-01', deadline: '2027-01-01', notice: 90, dueDate: null, tags: ['contract', 'renewal'], attachments: 2, watchers: 2, template: 't1', location: '—', notes: { en: 'Auto-renewal clause must be cancelled 90 days before expiry.', zh: '自动续约条款需在到期前 90 天取消。' }, progress: 60 },
    { id: 'i2', no: 'DT-1002', title: { en: 'First Aid Certificate — Ava Chen', zh: '急救证书 — Ava Chen' }, category: 'c3', dept: 'HR', owner: 'Ava Chen', backup: 'Mia Rodriguez', reviewer: 'Mia Rodriguez', status: 'NOT_STARTED', risk: 'ON_TRACK', validFrom: '2025-01-20', expiry: '2027-01-20', deadline: '2026-12-21', notice: 30, dueDate: null, tags: ['certification'], attachments: 1, watchers: 1, template: 't3', location: '—', notes: { en: 'Renew before expiry and upload the new certificate.', zh: '到期前换证并上传新证书。' }, progress: 0 },
    { id: 'i3', no: 'DT-1003', title: { en: 'Forklift License — Zoe Lin', zh: '叉车操作证 — Zoe Lin' }, category: 'c3', dept: 'HR', owner: 'Zoe Lin', backup: 'Mia Rodriguez', reviewer: 'Mia Rodriguez', status: 'PENDING_REVIEW', risk: 'ON_TRACK', validFrom: '2025-02-15', expiry: '2027-02-15', deadline: '2027-01-16', notice: 30, dueDate: null, tags: ['certification'], attachments: 2, watchers: 1, template: 't3', location: '—', notes: { en: 'Evidence submitted, waiting for HR confirmation.', zh: '已提交凭证，等待 HR 确认。' }, progress: 100 },
    { id: 'i4', no: 'DT-1004', title: { en: 'Monthly Database Backup Verification — 2026-12', zh: '月度数据库备份核查 — 2026-12' }, category: 'c4', dept: 'IT', owner: 'Liam Foster', backup: 'Ava Chen', reviewer: 'Liam Foster', status: 'IN_PROGRESS', risk: 'ON_TRACK', validFrom: '2026-12-01', expiry: null, deadline: '2026-12-25', notice: 3, dueDate: '2026-12-25', tags: ['inspection', 'recurring'], attachments: 0, watchers: 2, template: 't5', location: '—', notes: { en: 'Upload the signed check record when done.', zh: '完成后上传签字的检查记录。' }, progress: 40 },
    { id: 'i5', no: 'DT-1005', title: { en: 'Office Insurance Renewal — NYC Site', zh: '办公场所保险续保 — 纽约' }, category: 'c5', dept: 'Admin', owner: 'Ava Chen', backup: 'Liam Foster', reviewer: 'Ava Chen', status: 'NOT_STARTED', risk: 'OVERDUE', validFrom: '2025-12-15', expiry: '2026-12-15', deadline: '2026-11-15', notice: 30, dueDate: null, tags: ['insurance', 'location'], attachments: 1, watchers: 1, template: 't6', location: 'New York Office', notes: { en: 'Action deadline has passed; reminder repeats every 3 days.', zh: '行动截止日已过，逾期每 3 天重复提醒。' }, progress: 0 },
    { id: 'i6', no: 'DT-1006', title: { en: 'Fire Safety Inspection', zh: '消防安全检查' }, category: 'c4', dept: 'Admin', owner: 'Ava Chen', backup: '—', reviewer: 'Ava Chen', status: 'IN_PROGRESS', risk: 'OVERDUE', validFrom: '2026-09-01', expiry: '2026-10-31', deadline: '2026-10-31', notice: 7, dueDate: null, tags: ['inspection'], attachments: 0, watchers: 1, template: 't4', location: 'New York Office', notes: { en: 'Overdue and still in progress.', zh: '已逾期，仍在处理中。' }, progress: 25 },
    { id: 'i7', no: 'DT-1007', title: { en: 'Vendor Qualification Update', zh: '供应商资质更新' }, category: 'c2', dept: 'Procurement', owner: null, backup: '—', reviewer: 'Ava Chen', status: 'NOT_STARTED', risk: 'UNASSIGNED', validFrom: '2026-08-01', expiry: '2027-03-31', deadline: '2027-02-28', notice: 30, dueDate: null, tags: ['vendor'], attachments: 0, watchers: 0, template: 't6', location: '—', notes: { en: 'Owner left the workspace; reassignment required.', zh: '负责人已离开工作空间，需重新指派。' }, progress: 0 },
    { id: 'i8', no: 'DT-1008', title: { en: 'SSL Certificate Renewal', zh: 'SSL 证书续期' }, category: 'c2', dept: 'IT', owner: 'Liam Foster', backup: '—', reviewer: 'Liam Foster', status: 'ARCHIVED', risk: 'ON_TRACK', validFrom: '2025-11-01', expiry: '2026-11-01', deadline: '2026-10-01', notice: 30, dueDate: null, tags: ['certificate'], attachments: 1, watchers: 1, template: 't6', location: '—', notes: { en: 'Completed and archived; successor item DT-1009 created.', zh: '已完成并归档，后续事项 DT-1009 已创建。' }, progress: 100 }
  ];

  D.occurrences = [
    { id: 'o1', template: 't5', period: '2026-11', due: '2026-11-25', status: 'COMPLETED', owner: 'Liam Foster', evidence: true },
    { id: 'o2', template: 't5', period: '2026-12', due: '2026-12-25', status: 'IN_PROGRESS', owner: 'Liam Foster', evidence: false },
    { id: 'o3', template: 't5', period: '2027-01', due: '2027-01-25', status: 'NOT_STARTED', owner: 'Liam Foster', evidence: false }
  ];

  D.stats = { total: 42, dueSoon: 7, overdue: 3, awaitingMe: 5, pendingReview: 2, completedMonth: 12, deptDistribution: [
    { name: 'IT', value: 14 }, { name: 'HR', value: 12 }, { name: 'Admin', value: 8 }, { name: 'Procurement', value: 5 }, { name: 'General', value: 3 }
  ] };

  D.notifications = [
    { id: 'n1', type: 'OVERDUE', i18nKey: 'notification.item.overdue', params: { itemTitle: 'Office Insurance Renewal — NYC Site', days: 3 }, read: false, at: '2026-11-10T07:00:00Z', target: 'i5' },
    { id: 'n2', type: 'DUE_SOON', i18nKey: 'notification.item.dueSoon', params: { itemTitle: 'Office Software Service Contract Renewal', days: 12 }, read: false, at: '2026-11-10T06:30:00Z', target: 'i1' },
    { id: 'n3', type: 'PENDING_REVIEW', i18nKey: 'notification.item.pendingReview', params: { itemTitle: 'Forklift License — Zoe Lin' }, read: false, at: '2026-11-09T15:10:00Z', target: 'i3' },
    { id: 'n4', type: 'NEW_ASSIGNMENT', i18nKey: 'notification.item.assigned', params: { itemTitle: 'Monthly Database Backup Verification — 2026-12' }, read: true, at: '2026-11-09T09:00:00Z', target: 'i4' },
    { id: 'n5', type: 'HANDOVER', i18nKey: 'notification.item.handover', params: { from: 'Noah Weber', to: 'Ava Chen', count: 3 }, read: true, at: '2026-11-08T12:00:00Z', target: 'i7' },
    { id: 'n6', type: 'REJECTED', i18nKey: 'notification.item.rejected', params: { itemTitle: 'Fire Safety Inspection' }, read: true, at: '2026-11-07T10:20:00Z', target: 'i6' },
    { id: 'n7', type: 'REMINDER_FAILED', i18nKey: 'notification.reminder.failed', params: { itemTitle: 'Fire Safety Inspection' }, errorCode: 'SMTP_TIMEOUT', read: false, at: '2026-11-06T08:00:00Z', target: 'i6' }
  ];

  D.reminderPlans = [
    { id: 'p1', item: 'DT-1001', at: '2026-11-12T05:00:00Z', targets: 'Owner, Backup', status: 'PLANNED', channel: 'In-app', error: null },
    { id: 'p2', item: 'DT-1001', at: '2026-10-02T05:00:00Z', targets: 'Owner, Watcher', status: 'SENT', channel: 'In-app', error: null },
    { id: 'p3', item: 'DT-1006', at: '2026-11-03T05:00:00Z', targets: 'Owner', status: 'FAILED', channel: 'Email (P1)', error: 'SMTP_TIMEOUT' },
    { id: 'p4', item: 'DT-1001', at: '2026-09-15T05:00:00Z', targets: 'Owner', status: 'SUPERSEDED', channel: 'In-app', error: null },
    { id: 'p5', item: 'DT-1008', at: '2026-09-01T05:00:00Z', targets: 'Owner', status: 'SKIPPED', channel: 'In-app', error: null }
  ];

  D.activities = [
    { id: 'a1', item: 'i1', actor: 'Ava Chen', action: 'ITEM_CREATED', before: '—', after: 'Draft', remark: '', at: '2026-03-01T09:12:00Z' },
    { id: 'a2', item: 'i1', actor: 'Ava Chen', action: 'ITEM_DATE_CHANGED', before: 'action_deadline 2026-12-15', after: 'action_deadline 2027-01-01', remark: 'Contract amendment extended the notice period.', at: '2026-05-14T10:30:00Z' },
    { id: 'a3', item: 'i1', actor: 'Noah Weber', action: 'STATUS_CHANGED', before: 'Not started', after: 'In progress', remark: '', at: '2026-09-20T08:00:00Z' },
    { id: 'a4', item: 'i1', actor: 'Noah Weber', action: 'PROGRESS_UPDATED', before: '30%', after: '60%', remark: 'Legal review in progress.', at: '2026-10-30T14:22:00Z' },
    { id: 'a5', item: 'i1', actor: 'Ava Chen', action: 'ITEM_OWNER_CHANGED', before: 'Sofia Braun', after: 'Noah Weber', remark: 'Role change handover.', at: '2026-11-02T09:00:00Z' },
    { id: 'a6', item: 'i1', actor: 'System', action: 'REMINDER_PLANNED', before: '—', after: '60 / 30 / 7 days', remark: 'Recalculated after date change.', at: '2026-11-02T09:01:00Z' }
  ];

  D.handovers = [
    { id: 'h1', from: 'Noah Weber', to: 'Ava Chen', reason: 'Role change', items: 3, notified: true, confirmed: true, at: '2026-11-08T12:00:00Z' }
  ];

  D.auditLogs = [
    { actor: 'Ava Chen', action: 'USER_INVITED', target: 'ethan.park@example.com', ip: '192.0.2.••', at: '2026-11-09T10:00:00Z' },
    { actor: 'System', action: 'LOGIN_FAILED', target: 'zoe.lin@example.com', ip: '192.0.2.••', at: '2026-11-07T11:29:00Z' },
    { actor: 'Ava Chen', action: 'DEPT_UPDATED', target: 'Procurement', ip: '192.0.2.••', at: '2026-11-05T09:15:00Z' },
    { actor: 'Liam Foster', action: 'ITEM_SUBMITTED', target: 'DT-1004', ip: '192.0.2.••', at: '2026-11-04T16:40:00Z' },
    { actor: 'Ava Chen', action: 'TIMEZONE_CHANGED', target: 'America/New_York', ip: '192.0.2.••', at: '2026-11-02T08:00:00Z' },
    { actor: 'System', action: 'PERM_DENIED', target: 'DT-1007', ip: '192.0.2.••', at: '2026-11-01T07:22:00Z' }
  ];

  D.importTasks = [
    { id: 'im1', file: 'items_nov_2026.csv', status: 'COMPLETED', total: 24, success: 22, failed: 2, locale: 'en', at: '2026-11-09T09:30:00Z' }
  ];

  D.importErrors = [
    { row: 7, code: 'IO_EMAIL_NOT_MEMBER', reason: { en: 'Owner email is not an active member of this workspace.', zh: '负责人邮箱不是本工作空间的活跃成员。' } },
    { row: 15, code: 'IO_DATE_FORMAT', reason: { en: 'Expiry date must use YYYY-MM-DD.', zh: '到期日期必须使用 YYYY-MM-DD 格式。' } }
  ];

  D.exportTasks = [
    { id: 'ex1', scope: 'WORKSPACE', rows: 42, locale: 'en', at: '2026-11-09T18:00:00Z' }
  ];

  window.DT_DATA = D;
})();
