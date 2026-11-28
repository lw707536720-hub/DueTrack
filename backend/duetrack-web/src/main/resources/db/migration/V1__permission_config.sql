-- Configurable permission model (FSD decision D-02 and D-04 moved to P0).
-- One permission code serves button, API and data permission layers.
-- All instant columns are UTC DATETIME(3); the server OS time zone is never used.
-- English-only comments.

CREATE TABLE permission
(
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    code       VARCHAR(120) NOT NULL COMMENT 'Stable feature:operation code, e.g. item:update',
    feature    VARCHAR(60)  NOT NULL,
    operation  VARCHAR(20)  NOT NULL COMMENT 'create / read / update / delete / approve / export',
    i18n_key   VARCHAR(120) NOT NULL,
    created_at DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_permission_code (code),
    KEY idx_permission_feature (feature)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE workspace_role
(
    id             BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id   BIGINT      NOT NULL,
    role_key       VARCHAR(40) NOT NULL,
    name           VARCHAR(80) NOT NULL,
    i18n_key       VARCHAR(80) NOT NULL,
    data_scope     VARCHAR(20) NOT NULL COMMENT 'WORKSPACE / DEPARTMENT / SELF / GRANTED',
    is_system      TINYINT(1)  NOT NULL DEFAULT 0,
    export_allowed TINYINT(1)  NOT NULL DEFAULT 0 COMMENT 'Controls Viewer CSV export (D-04)',
    created_at     DATETIME(3) NOT NULL,
    updated_at     DATETIME(3) NOT NULL,
    updated_by     BIGINT      NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_role_ws_key (workspace_id, role_key),
    KEY idx_role_ws (workspace_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE role_permission
(
    role_id         BIGINT       NOT NULL,
    permission_code VARCHAR(120) NOT NULL,
    created_at      DATETIME(3)  NOT NULL,
    PRIMARY KEY (role_id, permission_code),
    KEY idx_rp_code (permission_code)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE role_data_scope
(
    id             BIGINT      NOT NULL AUTO_INCREMENT,
    role_id        BIGINT      NOT NULL,
    resource_type  VARCHAR(60) NOT NULL COMMENT 'e.g. ITEM / ATTACHMENT / AUDIT_LOG',
    data_scope     VARCHAR(20) NOT NULL,
    condition_json JSON        NULL COMMENT 'Optional extra predicates, never a SQL fragment',
    created_at     DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_rds_role_resource (role_id, resource_type),
    KEY idx_rds_role (role_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- Global permission dictionary: 17 features x 6 operations = 102 codes.
-- The four built-in roles are created per workspace by the application, because role rows
-- carry workspace_id. Role permission grants are seeded from RolePermissionMatrix.
INSERT INTO permission (code, feature, operation, i18n_key, created_at)
SELECT CONCAT(f.feature, ':', o.operation),
       f.feature,
       o.operation,
       CONCAT('permission.', f.feature, '.', o.operation),
       UTC_TIMESTAMP(3)
FROM (SELECT 'user' AS feature
      UNION ALL SELECT 'department'
      UNION ALL SELECT 'member'
      UNION ALL SELECT 'role'
      UNION ALL SELECT 'workspace'
      UNION ALL SELECT 'security'
      UNION ALL SELECT 'audit'
      UNION ALL SELECT 'item'
      UNION ALL SELECT 'recurrence'
      UNION ALL SELECT 'reminder'
      UNION ALL SELECT 'notification'
      UNION ALL SELECT 'handover'
      UNION ALL SELECT 'attachment'
      UNION ALL SELECT 'import'
      UNION ALL SELECT 'export'
      UNION ALL SELECT 'report'
      UNION ALL SELECT 'account') AS f
         CROSS JOIN (SELECT 'create' AS operation
                     UNION ALL SELECT 'read'
                     UNION ALL SELECT 'update'
                     UNION ALL SELECT 'delete'
                     UNION ALL SELECT 'approve'
                     UNION ALL SELECT 'export') AS o;
