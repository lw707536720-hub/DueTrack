-- Organization and identity: workspace, department, global user account, membership,
-- invitation and workspace settings.
-- No physical foreign keys: referential integrity is enforced by the application and covered
-- by indexes, which keeps migrations and bulk operations predictable.
-- Enum-like columns are VARCHAR and validated in the application layer.
-- All instant columns are UTC DATETIME(3); business dates are DATE.

CREATE TABLE workspace
(
    id                      BIGINT       NOT NULL AUTO_INCREMENT,
    name                    VARCHAR(120) NOT NULL,
    slug                    VARCHAR(64)  NOT NULL,
    timezone                VARCHAR(64)  NOT NULL COMMENT 'IANA id, e.g. America/New_York',
    locale                  VARCHAR(10)  NOT NULL DEFAULT 'en',
    date_format             VARCHAR(20)  NOT NULL DEFAULT 'YYYY-MM-DD',
    week_start              VARCHAR(10)  NOT NULL DEFAULT 'MONDAY' COMMENT 'MONDAY / SUNDAY',
    default_reminder_rule_id BIGINT      NULL,
    mode                    VARCHAR(20)  NOT NULL DEFAULT 'MULTI_DEPT' COMMENT 'MULTI_DEPT / SINGLE_DEPT',
    status                  VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / ARCHIVED',
    created_at              DATETIME(3)  NOT NULL,
    updated_at              DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_workspace_slug (slug),
    KEY idx_workspace_status (status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE app_user
(
    id                BIGINT       NOT NULL AUTO_INCREMENT,
    email             VARCHAR(255) NULL COMMENT 'Cleared on GDPR account deletion (D-05)',
    display_name      VARCHAR(80)  NOT NULL,
    password_hash     VARCHAR(255) NULL COMMENT 'NULL while status is INVITED',
    status            VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / INVITED / DISABLED / LOCKED / DELETED',
    locale            VARCHAR(10)  NOT NULL DEFAULT 'en',
    timezone          VARCHAR(64)  NOT NULL DEFAULT 'UTC',
    date_format       VARCHAR(20)  NOT NULL DEFAULT 'YYYY-MM-DD',
    week_start        VARCHAR(10)  NOT NULL DEFAULT 'MONDAY',
    failed_login_count INT         NOT NULL DEFAULT 0,
    locked_until      DATETIME(3)  NULL,
    last_login_at     DATETIME(3)  NULL,
    last_login_ip     VARCHAR(45)  NULL,
    created_at        DATETIME(3)  NOT NULL,
    updated_at        DATETIME(3)  NOT NULL,
    deleted_at        DATETIME(3)  NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_app_user_email (email),
    KEY idx_app_user_status (status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE department
(
    id                       BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id             BIGINT       NOT NULL,
    name                     VARCHAR(100) NOT NULL,
    code                     VARCHAR(32)  NOT NULL,
    description              TEXT         NULL,
    manager_user_id          BIGINT       NULL,
    default_reviewer_user_id BIGINT       NULL,
    default_reminder_rule_id BIGINT       NULL,
    status                   VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / ARCHIVED',
    created_at               DATETIME(3)  NOT NULL,
    updated_at               DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_department_ws_name (workspace_id, name),
    UNIQUE KEY uk_department_ws_code (workspace_id, code),
    KEY idx_department_ws_status (workspace_id, status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE workspace_member
(
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id  BIGINT      NOT NULL,
    user_id       BIGINT      NOT NULL,
    department_id BIGINT      NULL,
    role_id       BIGINT      NOT NULL COMMENT 'References workspace_role; configurable since D-02 moved to P0',
    status        VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' COMMENT 'INVITED / ACTIVE / REMOVED',
    invited_by    BIGINT      NULL,
    invited_at    DATETIME(3) NULL,
    joined_at     DATETIME(3) NULL,
    removed_at    DATETIME(3) NULL,
    created_at    DATETIME(3) NOT NULL,
    updated_at    DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_member_ws_user (workspace_id, user_id),
    KEY idx_member_user (user_id),
    KEY idx_member_ws_dept (workspace_id, department_id),
    KEY idx_member_ws_role (workspace_id, role_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE invitation
(
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id  BIGINT       NOT NULL,
    email         VARCHAR(255) NOT NULL,
    token_hash    VARCHAR(128) NOT NULL,
    role_id       BIGINT       NOT NULL,
    department_id BIGINT       NULL,
    expires_at    DATETIME(3)  NOT NULL,
    accepted_at   DATETIME(3)  NULL,
    created_by    BIGINT       NOT NULL,
    created_at    DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_invitation_token (token_hash),
    KEY idx_invitation_ws_email (workspace_id, email),
    KEY idx_invitation_expires (expires_at)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE workspace_setting
(
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    workspace_id  BIGINT      NOT NULL,
    settings_json JSON        NOT NULL COMMENT 'FS-06 security setting keys, no secrets',
    updated_by    BIGINT      NULL,
    updated_at    DATETIME(3) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_workspace_setting_ws (workspace_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;
