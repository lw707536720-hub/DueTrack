-- Reminder rules, generated plans, delivery logs and in-app notifications.
-- Plans are materialized so that a date change can recalculate them; idempotency_key is the
-- final protection against duplicate delivery and is also the Quartz job safety net.

CREATE TABLE reminder_rule
(
    id                  BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id        BIGINT       NOT NULL,
    scope               VARCHAR(20)  NOT NULL COMMENT 'WORKSPACE / DEPARTMENT / ITEM / TEMPLATE',
    scope_id            BIGINT       NULL,
    name                VARCHAR(100) NOT NULL,
    reminder_nodes      JSON         NOT NULL COMMENT 'Offset days before the base date, e.g. [-60,-30,-7,0]',
    targets             JSON         NOT NULL COMMENT 'OWNER / BACKUP / REVIEWER / WATCHER',
    overdue_repeat_days INT          NOT NULL DEFAULT 0,
    channel             VARCHAR(20)  NOT NULL DEFAULT 'IN_APP' COMMENT 'IN_APP; EMAIL is P1',
    is_default          TINYINT(1)   NOT NULL DEFAULT 0,
    created_at          DATETIME(3)  NOT NULL,
    updated_at          DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_rule_ws_scope (workspace_id, scope, scope_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE reminder_plan
(
    id              BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id    BIGINT      NOT NULL,
    item_id         BIGINT      NOT NULL,
    occurrence_id   BIGINT      NULL,
    rule_id         BIGINT      NOT NULL,
    planned_at      DATETIME(3) NOT NULL COMMENT 'UTC instant computed from the workspace business date',
    targets_json    JSON        NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'PLANNED'
        COMMENT 'PLANNED / SENT / FAILED / RETRIED / SKIPPED / SUPERSEDED',
    idempotency_key VARCHAR(128) NOT NULL COMMENT 'item_id + occurrence_id + rule_id + planned_at',
    created_at      DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_reminder_plan_idempotency (idempotency_key),
    KEY idx_reminder_plan_status_planned (status, planned_at),
    KEY idx_reminder_plan_item_planned (item_id, planned_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE reminder_log
(
    id               BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id     BIGINT      NOT NULL,
    plan_id          BIGINT      NOT NULL,
    item_id          BIGINT      NOT NULL,
    planned_at       DATETIME(3) NOT NULL,
    sent_at          DATETIME(3) NULL,
    channel          VARCHAR(20) NOT NULL DEFAULT 'IN_APP',
    result           VARCHAR(20) NOT NULL COMMENT 'SENT / FAILED / SKIPPED',
    error_code       VARCHAR(64) NULL,
    error_msg        TEXT        NULL,
    attempt_no       INT         NOT NULL DEFAULT 1,
    rendered_locale  VARCHAR(10) NOT NULL,
    rendered_content TEXT        NULL COMMENT 'Snapshot for troubleshooting only; never a source of truth',
    created_at       DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_reminder_log_item_planned (item_id, planned_at),
    KEY idx_reminder_log_plan (plan_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE notification
(
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT       NOT NULL,
    user_id      BIGINT       NOT NULL,
    type         VARCHAR(30)  NOT NULL COMMENT 'OVERDUE / DUE_SOON / PENDING_REVIEW / NEW_ASSIGNMENT / HANDOVER / REJECTED / REMINDER_FAILED',
    i18n_key     VARCHAR(120) NOT NULL,
    payload_json JSON         NOT NULL COMMENT 'Interpolation parameters only, no rendered text',
    is_mandatory TINYINT(1)   NOT NULL DEFAULT 0,
    read_at      DATETIME(3)  NULL,
    created_at   DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_notification_user_read (user_id, read_at),
    KEY idx_notification_ws_created (workspace_id, created_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;
