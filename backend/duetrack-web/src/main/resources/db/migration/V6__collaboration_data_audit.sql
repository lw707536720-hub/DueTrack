-- Collaboration, data exchange and audit: attachments, item activity, handovers, CSV tasks
-- and the append-only security audit log.
-- Audit rows are never updated or deleted by normal members; the application only inserts.

CREATE TABLE item_attachment
(
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT       NOT NULL,
    item_id      BIGINT       NOT NULL,
    file_name    VARCHAR(255) NOT NULL,
    mime         VARCHAR(100) NOT NULL,
    size_bytes   BIGINT       NOT NULL,
    storage_key  VARCHAR(128) NOT NULL COMMENT 'Random opaque key, never a public path',
    sha256       CHAR(64)     NOT NULL,
    category     VARCHAR(20)  NOT NULL DEFAULT 'EVIDENCE',
    uploaded_by  BIGINT       NOT NULL,
    uploaded_at  DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_attachment_storage_key (storage_key),
    KEY idx_attachment_item (item_id),
    KEY idx_attachment_ws (workspace_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE item_activity
(
    id                  BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id        BIGINT       NOT NULL,
    item_id             BIGINT       NOT NULL,
    actor_user_id       BIGINT       NULL,
    actor_name_snapshot VARCHAR(80)  NOT NULL,
    action              VARCHAR(60)  NOT NULL,
    before_json         JSON         NULL,
    after_json          JSON         NULL,
    remark              VARCHAR(500) NULL,
    created_at          DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_activity_item_created (item_id, created_at),
    KEY idx_activity_ws_created (workspace_id, created_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE handover_record
(
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT       NOT NULL,
    from_user_id BIGINT       NOT NULL,
    to_user_id   BIGINT       NOT NULL,
    reason       VARCHAR(500) NULL,
    notified     TINYINT(1)   NOT NULL DEFAULT 0,
    confirmed_at DATETIME(3)  NULL,
    item_count   INT          NOT NULL DEFAULT 0,
    created_by   BIGINT       NOT NULL,
    created_at   DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_handover_ws_created (workspace_id, created_at),
    KEY idx_handover_to (to_user_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE handover_item
(
    id              BIGINT NOT NULL AUTO_INCREMENT,
    handover_id     BIGINT NOT NULL,
    item_id         BIGINT NOT NULL,
    before_owner_id BIGINT NULL,
    after_owner_id  BIGINT NULL,
    workspace_id    BIGINT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_handover_item (handover_id, item_id),
    KEY idx_handover_item_item (item_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE import_task
(
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT       NOT NULL,
    file_name    VARCHAR(255) NOT NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING / RUNNING / COMPLETED / FAILED',
    total_rows   INT          NOT NULL DEFAULT 0,
    success_rows INT          NOT NULL DEFAULT 0,
    failed_rows  INT          NOT NULL DEFAULT 0,
    report_key   VARCHAR(128) NULL COMMENT 'Opaque key of the generated error report',
    created_by   BIGINT       NOT NULL,
    created_at   DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_import_ws_created (workspace_id, created_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE export_task
(
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT       NOT NULL,
    scope        VARCHAR(20)  NOT NULL COMMENT 'WORKSPACE / DEPARTMENT / ITEM',
    scope_id     BIGINT       NULL,
    locale       VARCHAR(10)  NOT NULL,
    row_count    INT          NOT NULL DEFAULT 0,
    status       VARCHAR(20)  NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING / RUNNING / COMPLETED / FAILED',
    file_key     VARCHAR(128) NULL,
    created_by   BIGINT       NOT NULL,
    created_at   DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_export_ws_created (workspace_id, created_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE audit_log
(
    id                  BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id        BIGINT       NULL COMMENT 'NULL for authentication events before workspace resolution',
    actor_user_id       BIGINT       NULL,
    actor_name_snapshot VARCHAR(80)  NOT NULL,
    action              VARCHAR(60)  NOT NULL,
    target_type         VARCHAR(40)  NULL,
    target_id           VARCHAR(64)  NULL COMMENT 'Item id, email or URI depending on the action',
    before_json         JSON         NULL,
    after_json          JSON         NULL,
    ip                  VARCHAR(45)  NULL COMMENT 'Masked before persistence',
    user_agent          VARCHAR(255) NULL,
    trace_id            VARCHAR(64)  NULL,
    created_at          DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_audit_ws_action_created (workspace_id, action, created_at),
    KEY idx_audit_actor_created (actor_user_id, created_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;
