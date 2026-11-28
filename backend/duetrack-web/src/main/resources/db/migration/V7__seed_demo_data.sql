-- Demo seed for the first workspace. Safe to keep for local evaluation; remove or replace it
-- before production. The bootstrap administrator account is created by the application on the
-- first start because the password hash must be generated with the configured encoder.

INSERT INTO workspace (id, name, slug, timezone, locale, date_format, week_start, mode, status, created_at, updated_at)
VALUES (1, 'Northwind Ops', 'northwind-ops', 'America/New_York', 'en', 'MM/DD/YYYY', 'MONDAY', 'MULTI_DEPT',
        'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO workspace_role (id, workspace_id, role_key, name, i18n_key, data_scope, is_system, export_allowed,
                            created_at, updated_at)
VALUES (1, 1, 'WORKSPACE_ADMIN', 'Workspace Admin', 'role.workspaceAdmin', 'WORKSPACE', 1, 1,
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
       (2, 1, 'DEPT_MANAGER', 'Department Manager', 'role.deptManager', 'DEPARTMENT', 1, 1,
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
       (3, 1, 'MEMBER', 'Member', 'role.member', 'SELF', 1, 0,
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
       (4, 1, 'VIEWER', 'Viewer', 'role.viewer', 'GRANTED', 1, 0,
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

-- Workspace Admin can do everything.
INSERT INTO role_permission (role_id, permission_code, created_at)
SELECT 1, code, UTC_TIMESTAMP(3)
FROM permission;

-- Department Manager: full business modules, read-only administration.
INSERT INTO role_permission (role_id, permission_code, created_at)
SELECT 2, code, UTC_TIMESTAMP(3)
FROM permission
WHERE feature IN ('department', 'member', 'item', 'recurrence', 'reminder', 'notification',
                  'handover', 'attachment', 'import', 'export', 'report', 'account')
   OR (feature IN ('workspace', 'security', 'audit') AND operation = 'read');

-- Member: own items, own attachments, notifications, read-only reports.
INSERT INTO role_permission (role_id, permission_code, created_at)
SELECT 3, code, UTC_TIMESTAMP(3)
FROM permission
WHERE (feature = 'item' AND operation IN ('create', 'read', 'update'))
   OR (feature = 'attachment' AND operation IN ('create', 'read', 'update', 'delete'))
   OR (feature = 'notification' AND operation IN ('read', 'update'))
   OR (feature = 'report' AND operation = 'read')
   OR (feature = 'account' AND operation IN ('read', 'update'))
   OR (feature = 'export' AND operation = 'export');

-- Viewer: read-only access, export controlled by workspace_role.export_allowed.
INSERT INTO role_permission (role_id, permission_code, created_at)
SELECT 4, code, UTC_TIMESTAMP(3)
FROM permission
WHERE operation = 'read'
  AND feature IN ('item', 'attachment', 'report', 'workspace', 'department', 'member', 'notification');

INSERT INTO item_category (workspace_id, name, i18n_key, color, sort, is_system, created_at)
VALUES (1, 'Contract Renewal', 'item.category.contract', '#6366f1', 1, 1, UTC_TIMESTAMP(3)),
       (1, 'License / Permit', 'item.category.license', '#0891b2', 2, 1, UTC_TIMESTAMP(3)),
       (1, 'Certification', 'item.category.certification', '#7c3aed', 3, 1, UTC_TIMESTAMP(3)),
       (1, 'Inspection', 'item.category.inspection', '#059669', 4, 1, UTC_TIMESTAMP(3)),
       (1, 'Insurance', 'item.category.insurance', '#d97706', 5, 1, UTC_TIMESTAMP(3)),
       (1, 'Other', 'item.category.other', '#64748b', 99, 1, UTC_TIMESTAMP(3));

INSERT INTO reminder_rule (workspace_id, scope, scope_id, name, reminder_nodes, targets, overdue_repeat_days,
                           channel, is_default, created_at, updated_at)
VALUES (1, 'WORKSPACE', 1, 'Workspace default', JSON_ARRAY(-60, -30, -7, 0),
        JSON_ARRAY('OWNER', 'BACKUP', 'REVIEWER'), 3, 'IN_APP', 1, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO department (workspace_id, name, code, description, status, created_at, updated_at)
VALUES (1, 'General', 'GEN', 'Default department for single-department mode', 'ACTIVE',
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO workspace_setting (workspace_id, settings_json, updated_at)
VALUES (1, JSON_OBJECT('passwordMinLength', 12,
                       'passwordAlgorithm', 'argon2id',
                       'sessionIdleMinutes', 30,
                       'maxFailedLogins', 5,
                       'lockMinutes', 15,
                       'csrfEnabled', true,
                       'swaggerEnabled', false,
                       'rateLimitPerMinute', 10),
        UTC_TIMESTAMP(3));
