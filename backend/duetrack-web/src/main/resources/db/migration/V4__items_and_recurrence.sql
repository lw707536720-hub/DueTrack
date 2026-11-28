-- Due items and recurrence: categories, tags, the item aggregate, watchers, tags link,
-- recurrence templates and generated occurrences.
-- Business dates are DATE; instants are UTC DATETIME(3). No physical foreign keys.

CREATE TABLE item_category
(
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT      NOT NULL,
    name         VARCHAR(80) NOT NULL,
    i18n_key     VARCHAR(80) NOT NULL,
    color        VARCHAR(7)  NOT NULL DEFAULT '#64748b',
    sort         INT         NOT NULL DEFAULT 0,
    is_system    TINYINT(1)  NOT NULL DEFAULT 0,
    created_at   DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_category_ws_name (workspace_id, name),
    KEY idx_category_ws_sort (workspace_id, sort)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE tag
(
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT      NOT NULL,
    name         VARCHAR(50) NOT NULL,
    created_at   DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_tag_ws_name (workspace_id, name)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE due_item
(
    id                       BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id             BIGINT       NOT NULL,
    item_no                  VARCHAR(32)  NOT NULL COMMENT 'Human readable id, e.g. DT-1001',
    title                    VARCHAR(200) NOT NULL,
    description              TEXT         NULL,
    category_id              BIGINT       NULL,
    department_id            BIGINT       NULL,
    owner_user_id            BIGINT       NULL COMMENT 'NULL means Unassigned',
    backup_owner_user_id     BIGINT       NULL,
    reviewer_user_id         BIGINT       NULL,
    status                   VARCHAR(20)  NOT NULL DEFAULT 'DRAFT'
        COMMENT 'DRAFT / NOT_STARTED / IN_PROGRESS / PENDING_REVIEW / COMPLETED / CANCELLED / ARCHIVED',
    valid_from               DATE         NULL,
    expiry_date              DATE         NULL,
    action_deadline          DATE         NULL COMMENT 'expiry_date - notice_period_days unless overridden',
    notice_period_days       INT          NOT NULL DEFAULT 0,
    auto_renew               TINYINT(1)   NOT NULL DEFAULT 0,
    location_id              BIGINT       NULL COMMENT 'P1 feature, reserved',
    recurrence_template_id   BIGINT       NULL,
    predecessor_item_id      BIGINT       NULL,
    cancel_reason            VARCHAR(500) NULL,
    archived_at              DATETIME(3)  NULL,
    created_by               BIGINT       NOT NULL,
    created_at               DATETIME(3)  NOT NULL,
    updated_at               DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_due_item_no (item_no),
    KEY idx_item_ws_dept_status_deadline (workspace_id, department_id, status, action_deadline),
    KEY idx_item_ws_owner_status (workspace_id, owner_user_id, status),
    KEY idx_item_ws_expiry (workspace_id, expiry_date),
    KEY idx_item_ws_category (workspace_id, category_id),
    KEY idx_item_ws_updated (workspace_id, updated_at),
    KEY idx_item_template (recurrence_template_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE due_item_watcher
(
    item_id      BIGINT      NOT NULL,
    user_id      BIGINT      NOT NULL,
    workspace_id BIGINT      NOT NULL,
    created_at   DATETIME(3) NOT NULL,
    PRIMARY KEY (item_id, user_id),
    KEY idx_watcher_ws_user (workspace_id, user_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE due_item_tag
(
    item_id      BIGINT      NOT NULL,
    tag_id       BIGINT      NOT NULL,
    workspace_id BIGINT      NOT NULL,
    created_at   DATETIME(3) NOT NULL,
    PRIMARY KEY (item_id, tag_id),
    KEY idx_item_tag_tag (tag_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE recurrence_template
(
    id                       BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id             BIGINT       NOT NULL,
    name                     VARCHAR(120) NOT NULL,
    category_id              BIGINT       NULL,
    department_id            BIGINT       NULL,
    rrule                    VARCHAR(255) NOT NULL COMMENT 'Simplified RRULE, e.g. FREQ=MONTHLY;INTERVAL=1',
    due_offset_days          INT          NOT NULL DEFAULT 0,
    default_owner_user_id    BIGINT       NULL,
    default_reviewer_user_id BIGINT       NULL,
    default_reminder_rule_id BIGINT       NULL,
    must_upload_evidence     TINYINT(1)   NOT NULL DEFAULT 0,
    completion_instruction   TEXT         NULL,
    next_generate_at         DATETIME(3)  NULL,
    status                   VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / PAUSED / ARCHIVED',
    created_at               DATETIME(3)  NOT NULL,
    updated_at               DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_template_ws_status (workspace_id, status),
    KEY idx_template_next_generate (next_generate_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE due_item_occurrence
(
    id             BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id   BIGINT      NOT NULL,
    template_id    BIGINT      NOT NULL,
    item_id        BIGINT      NULL,
    period_key     VARCHAR(32) NOT NULL COMMENT 'Stable period key, e.g. 2026-12',
    due_date       DATE        NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    completed_at   DATETIME(3) NULL,
    skipped_reason VARCHAR(500) NULL,
    is_overridden  TINYINT(1)  NOT NULL DEFAULT 0,
    created_at     DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_occurrence_template_period (template_id, period_key),
    KEY idx_occurrence_ws_due (workspace_id, due_date),
    KEY idx_occurrence_item (item_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;
