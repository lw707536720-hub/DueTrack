-- P1 feature completion: locations, external contacts and extension requests.
-- Adds the three permission features, their tables and the demo rows used by the UI.
-- No physical foreign keys; referential integrity is enforced by the application.

INSERT INTO permission (code, feature, operation, i18n_key, created_at)
SELECT CONCAT(f.feature, ':', o.operation), f.feature, o.operation,
       CONCAT('permission.', f.feature, '.', o.operation), UTC_TIMESTAMP(3)
FROM (SELECT 'location' AS feature
      UNION ALL SELECT 'contact'
      UNION ALL SELECT 'extension') AS f
         CROSS JOIN (SELECT 'create' AS operation
                     UNION ALL SELECT 'read'
                     UNION ALL SELECT 'update'
                     UNION ALL SELECT 'delete'
                     UNION ALL SELECT 'approve'
                     UNION ALL SELECT 'export') AS o;

-- Workspace Admin keeps full control of the new features.
INSERT IGNORE INTO role_permission (role_id, permission_code, created_at)
SELECT r.id, p.code, UTC_TIMESTAMP(3)
FROM workspace_role r
         CROSS JOIN permission p
WHERE r.role_key = 'WORKSPACE_ADMIN'
  AND p.feature IN ('location', 'contact', 'extension');

-- Department Manager may maintain locations and contacts and decide extensions.
INSERT IGNORE INTO role_permission (role_id, permission_code, created_at)
SELECT r.id, p.code, UTC_TIMESTAMP(3)
FROM workspace_role r
         CROSS JOIN permission p
WHERE r.role_key = 'DEPT_MANAGER'
  AND (p.feature IN ('location', 'contact')
    OR (p.feature = 'extension' AND p.operation IN ('create', 'read', 'update', 'approve')));

-- Members may read reference data and request their own extensions.
INSERT IGNORE INTO role_permission (role_id, permission_code, created_at)
SELECT r.id, p.code, UTC_TIMESTAMP(3)
FROM workspace_role r
         CROSS JOIN permission p
WHERE r.role_key = 'MEMBER'
  AND ((p.feature IN ('location', 'contact') AND p.operation = 'read')
    OR (p.feature = 'extension' AND p.operation IN ('create', 'read', 'update')));

-- Viewers stay read-only.
INSERT IGNORE INTO role_permission (role_id, permission_code, created_at)
SELECT r.id, p.code, UTC_TIMESTAMP(3)
FROM workspace_role r
         CROSS JOIN permission p
WHERE r.role_key = 'VIEWER'
  AND p.operation = 'read'
  AND p.feature IN ('location', 'contact', 'extension');

CREATE TABLE `location`
(
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT       NOT NULL,
    name         VARCHAR(120) NOT NULL,
    country      VARCHAR(80)  NULL,
    state        VARCHAR(80)  NULL,
    address      VARCHAR(255) NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / ARCHIVED',
    created_at   DATETIME(3)  NOT NULL,
    updated_at   DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_location_ws_name (workspace_id, name),
    KEY idx_location_ws_status (workspace_id, status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE external_contact
(
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT       NOT NULL,
    name         VARCHAR(100) NOT NULL,
    email        VARCHAR(255) NULL,
    phone        VARCHAR(40)  NULL,
    organization VARCHAR(120) NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / ARCHIVED',
    created_at   DATETIME(3)  NOT NULL,
    updated_at   DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_contact_ws_email (workspace_id, email),
    KEY idx_contact_ws_status (workspace_id, status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE extension_request
(
    id                BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id      BIGINT       NOT NULL,
    item_id           BIGINT       NOT NULL,
    old_deadline      DATE         NULL,
    new_deadline      DATE         NOT NULL,
    reason            VARCHAR(500) NOT NULL,
    requester_user_id BIGINT       NOT NULL,
    approver_user_id  BIGINT       NULL,
    status            VARCHAR(20)  NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING / APPROVED / REJECTED',
    decision_note     VARCHAR(500) NULL,
    decided_at        DATETIME(3)  NULL,
    created_at        DATETIME(3)  NOT NULL,
    updated_at        DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_extension_ws_status (workspace_id, status),
    KEY idx_extension_item (item_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

ALTER TABLE due_item
    ADD COLUMN external_contact_id BIGINT NULL COMMENT 'P1 external contact reference' AFTER location_id,
    ADD COLUMN archived_from VARCHAR(20) NULL COMMENT 'Status before archiving, used by restore' AFTER archived_at,
    ADD COLUMN deleted_at DATETIME(3) NULL COMMENT 'Set when a draft is moved to the recycle bin' AFTER archived_from;

CREATE INDEX idx_due_item_deleted ON due_item (workspace_id, deleted_at);

INSERT INTO `location` (workspace_id, name, country, state, address, status, created_at, updated_at)
VALUES (1, 'HQ - New York', 'United States', 'NY', '350 Fifth Avenue', 'ACTIVE',
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
       (1, 'Warehouse - Newark', 'United States', 'NJ', '12 Port Road', 'ACTIVE',
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO external_contact (workspace_id, name, email, phone, organization, status, created_at, updated_at)
VALUES (1, 'Dana Whitfield', 'dana.whitfield@example.com', '+1 201 555 0142', 'Northwind Facilities',
        'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
       (1, 'Marek Nowak', 'marek.nowak@example.com', '+48 22 555 0198', 'Baltic Compliance',
        'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

UPDATE due_item SET location_id = 1 WHERE workspace_id = 1 AND id IN (1, 3, 5);
