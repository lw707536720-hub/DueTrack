-- DueTrack full schema and seed for MySQL 8 (utf8mb4).
-- Generated from Flyway V1..V7. Run once on an empty schema.
-- If you run this manually, start the backend with FLYWAY_ENABLED=false.

-- ===== V1__permission_config.sql =====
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


-- ===== V2__quartz_mysql.sql =====
-- Quartz 2.3.2 JDBC JobStore DDL for MySQL 8 / InnoDB, extracted from the official Quartz distribution.
-- DROP statements were removed because Flyway owns the schema; initialize-schema is set to never.
--
-- In your Quartz properties file, you'll need to set
-- org.quartz.jobStore.driverDelegateClass = org.quartz.impl.jdbcjobstore.StdJDBCDelegate
--
--
-- By: Ron Cordell - roncordell
--  I didn't see this anywhere, so I thought I'd post it here. This is the script from Quartz to create the tables in a MySQL database, modified to use INNODB instead of MYISAM.


CREATE TABLE QRTZ_JOB_DETAILS(
SCHED_NAME VARCHAR(120) NOT NULL,
JOB_NAME VARCHAR(190) NOT NULL,
JOB_GROUP VARCHAR(190) NOT NULL,
DESCRIPTION VARCHAR(250) NULL,
JOB_CLASS_NAME VARCHAR(250) NOT NULL,
IS_DURABLE VARCHAR(1) NOT NULL,
IS_NONCONCURRENT VARCHAR(1) NOT NULL,
IS_UPDATE_DATA VARCHAR(1) NOT NULL,
REQUESTS_RECOVERY VARCHAR(1) NOT NULL,
JOB_DATA BLOB NULL,
PRIMARY KEY (SCHED_NAME,JOB_NAME,JOB_GROUP))
ENGINE=InnoDB;

CREATE TABLE QRTZ_TRIGGERS (
SCHED_NAME VARCHAR(120) NOT NULL,
TRIGGER_NAME VARCHAR(190) NOT NULL,
TRIGGER_GROUP VARCHAR(190) NOT NULL,
JOB_NAME VARCHAR(190) NOT NULL,
JOB_GROUP VARCHAR(190) NOT NULL,
DESCRIPTION VARCHAR(250) NULL,
NEXT_FIRE_TIME BIGINT(13) NULL,
PREV_FIRE_TIME BIGINT(13) NULL,
PRIORITY INTEGER NULL,
TRIGGER_STATE VARCHAR(16) NOT NULL,
TRIGGER_TYPE VARCHAR(8) NOT NULL,
START_TIME BIGINT(13) NOT NULL,
END_TIME BIGINT(13) NULL,
CALENDAR_NAME VARCHAR(190) NULL,
MISFIRE_INSTR SMALLINT(2) NULL,
JOB_DATA BLOB NULL,
PRIMARY KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP),
FOREIGN KEY (SCHED_NAME,JOB_NAME,JOB_GROUP)
REFERENCES QRTZ_JOB_DETAILS(SCHED_NAME,JOB_NAME,JOB_GROUP))
ENGINE=InnoDB;

CREATE TABLE QRTZ_SIMPLE_TRIGGERS (
SCHED_NAME VARCHAR(120) NOT NULL,
TRIGGER_NAME VARCHAR(190) NOT NULL,
TRIGGER_GROUP VARCHAR(190) NOT NULL,
REPEAT_COUNT BIGINT(7) NOT NULL,
REPEAT_INTERVAL BIGINT(12) NOT NULL,
TIMES_TRIGGERED BIGINT(10) NOT NULL,
PRIMARY KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP),
FOREIGN KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP)
REFERENCES QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP))
ENGINE=InnoDB;

CREATE TABLE QRTZ_CRON_TRIGGERS (
SCHED_NAME VARCHAR(120) NOT NULL,
TRIGGER_NAME VARCHAR(190) NOT NULL,
TRIGGER_GROUP VARCHAR(190) NOT NULL,
CRON_EXPRESSION VARCHAR(120) NOT NULL,
TIME_ZONE_ID VARCHAR(80),
PRIMARY KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP),
FOREIGN KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP)
REFERENCES QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP))
ENGINE=InnoDB;

CREATE TABLE QRTZ_SIMPROP_TRIGGERS
  (
    SCHED_NAME VARCHAR(120) NOT NULL,
    TRIGGER_NAME VARCHAR(190) NOT NULL,
    TRIGGER_GROUP VARCHAR(190) NOT NULL,
    STR_PROP_1 VARCHAR(512) NULL,
    STR_PROP_2 VARCHAR(512) NULL,
    STR_PROP_3 VARCHAR(512) NULL,
    INT_PROP_1 INT NULL,
    INT_PROP_2 INT NULL,
    LONG_PROP_1 BIGINT NULL,
    LONG_PROP_2 BIGINT NULL,
    DEC_PROP_1 NUMERIC(13,4) NULL,
    DEC_PROP_2 NUMERIC(13,4) NULL,
    BOOL_PROP_1 VARCHAR(1) NULL,
    BOOL_PROP_2 VARCHAR(1) NULL,
    PRIMARY KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP),
    FOREIGN KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP)
    REFERENCES QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP))
ENGINE=InnoDB;

CREATE TABLE QRTZ_BLOB_TRIGGERS (
SCHED_NAME VARCHAR(120) NOT NULL,
TRIGGER_NAME VARCHAR(190) NOT NULL,
TRIGGER_GROUP VARCHAR(190) NOT NULL,
BLOB_DATA BLOB NULL,
PRIMARY KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP),
INDEX (SCHED_NAME,TRIGGER_NAME, TRIGGER_GROUP),
FOREIGN KEY (SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP)
REFERENCES QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP))
ENGINE=InnoDB;

CREATE TABLE QRTZ_CALENDARS (
SCHED_NAME VARCHAR(120) NOT NULL,
CALENDAR_NAME VARCHAR(190) NOT NULL,
CALENDAR BLOB NOT NULL,
PRIMARY KEY (SCHED_NAME,CALENDAR_NAME))
ENGINE=InnoDB;

CREATE TABLE QRTZ_PAUSED_TRIGGER_GRPS (
SCHED_NAME VARCHAR(120) NOT NULL,
TRIGGER_GROUP VARCHAR(190) NOT NULL,
PRIMARY KEY (SCHED_NAME,TRIGGER_GROUP))
ENGINE=InnoDB;

CREATE TABLE QRTZ_FIRED_TRIGGERS (
SCHED_NAME VARCHAR(120) NOT NULL,
ENTRY_ID VARCHAR(95) NOT NULL,
TRIGGER_NAME VARCHAR(190) NOT NULL,
TRIGGER_GROUP VARCHAR(190) NOT NULL,
INSTANCE_NAME VARCHAR(190) NOT NULL,
FIRED_TIME BIGINT(13) NOT NULL,
SCHED_TIME BIGINT(13) NOT NULL,
PRIORITY INTEGER NOT NULL,
STATE VARCHAR(16) NOT NULL,
JOB_NAME VARCHAR(190) NULL,
JOB_GROUP VARCHAR(190) NULL,
IS_NONCONCURRENT VARCHAR(1) NULL,
REQUESTS_RECOVERY VARCHAR(1) NULL,
PRIMARY KEY (SCHED_NAME,ENTRY_ID))
ENGINE=InnoDB;

CREATE TABLE QRTZ_SCHEDULER_STATE (
SCHED_NAME VARCHAR(120) NOT NULL,
INSTANCE_NAME VARCHAR(190) NOT NULL,
LAST_CHECKIN_TIME BIGINT(13) NOT NULL,
CHECKIN_INTERVAL BIGINT(13) NOT NULL,
PRIMARY KEY (SCHED_NAME,INSTANCE_NAME))
ENGINE=InnoDB;

CREATE TABLE QRTZ_LOCKS (
SCHED_NAME VARCHAR(120) NOT NULL,
LOCK_NAME VARCHAR(40) NOT NULL,
PRIMARY KEY (SCHED_NAME,LOCK_NAME))
ENGINE=InnoDB;

CREATE INDEX IDX_QRTZ_J_REQ_RECOVERY ON QRTZ_JOB_DETAILS(SCHED_NAME,REQUESTS_RECOVERY);
CREATE INDEX IDX_QRTZ_J_GRP ON QRTZ_JOB_DETAILS(SCHED_NAME,JOB_GROUP);

CREATE INDEX IDX_QRTZ_T_J ON QRTZ_TRIGGERS(SCHED_NAME,JOB_NAME,JOB_GROUP);
CREATE INDEX IDX_QRTZ_T_JG ON QRTZ_TRIGGERS(SCHED_NAME,JOB_GROUP);
CREATE INDEX IDX_QRTZ_T_C ON QRTZ_TRIGGERS(SCHED_NAME,CALENDAR_NAME);
CREATE INDEX IDX_QRTZ_T_G ON QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_GROUP);
CREATE INDEX IDX_QRTZ_T_STATE ON QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_STATE);
CREATE INDEX IDX_QRTZ_T_N_STATE ON QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP,TRIGGER_STATE);
CREATE INDEX IDX_QRTZ_T_N_G_STATE ON QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_GROUP,TRIGGER_STATE);
CREATE INDEX IDX_QRTZ_T_NEXT_FIRE_TIME ON QRTZ_TRIGGERS(SCHED_NAME,NEXT_FIRE_TIME);
CREATE INDEX IDX_QRTZ_T_NFT_ST ON QRTZ_TRIGGERS(SCHED_NAME,TRIGGER_STATE,NEXT_FIRE_TIME);
CREATE INDEX IDX_QRTZ_T_NFT_MISFIRE ON QRTZ_TRIGGERS(SCHED_NAME,MISFIRE_INSTR,NEXT_FIRE_TIME);
CREATE INDEX IDX_QRTZ_T_NFT_ST_MISFIRE ON QRTZ_TRIGGERS(SCHED_NAME,MISFIRE_INSTR,NEXT_FIRE_TIME,TRIGGER_STATE);
CREATE INDEX IDX_QRTZ_T_NFT_ST_MISFIRE_GRP ON QRTZ_TRIGGERS(SCHED_NAME,MISFIRE_INSTR,NEXT_FIRE_TIME,TRIGGER_GROUP,TRIGGER_STATE);

CREATE INDEX IDX_QRTZ_FT_TRIG_INST_NAME ON QRTZ_FIRED_TRIGGERS(SCHED_NAME,INSTANCE_NAME);
CREATE INDEX IDX_QRTZ_FT_INST_JOB_REQ_RCVRY ON QRTZ_FIRED_TRIGGERS(SCHED_NAME,INSTANCE_NAME,REQUESTS_RECOVERY);
CREATE INDEX IDX_QRTZ_FT_J_G ON QRTZ_FIRED_TRIGGERS(SCHED_NAME,JOB_NAME,JOB_GROUP);
CREATE INDEX IDX_QRTZ_FT_JG ON QRTZ_FIRED_TRIGGERS(SCHED_NAME,JOB_GROUP);
CREATE INDEX IDX_QRTZ_FT_T_G ON QRTZ_FIRED_TRIGGERS(SCHED_NAME,TRIGGER_NAME,TRIGGER_GROUP);
CREATE INDEX IDX_QRTZ_FT_TG ON QRTZ_FIRED_TRIGGERS(SCHED_NAME,TRIGGER_GROUP);

commit;


-- ===== V3__organization.sql =====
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


-- ===== V4__items_and_recurrence.sql =====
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


-- ===== V5__reminders_and_notifications.sql =====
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


-- ===== V6__collaboration_data_audit.sql =====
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


-- ===== V7__seed_demo_data.sql =====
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


-- ============================================================================
-- V8 business features (mirrors Flyway V8__business_features.sql)
-- ============================================================================
-- Business phase additions: built-in item templates plus local evaluation data.
-- Flyway executes this migration automatically on startup. Demo rows are safe for local
-- evaluation only and must be removed or replaced before production.

CREATE TABLE item_template
(
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id   BIGINT       NOT NULL,
    name           VARCHAR(80)  NOT NULL,
    i18n_key       VARCHAR(80)  NOT NULL,
    category_id    BIGINT       NULL,
    defaults_json  JSON         NOT NULL COMMENT 'Form defaults for the six built-in templates',
    sort           INT          NOT NULL DEFAULT 0,
    is_system      TINYINT(1)   NOT NULL DEFAULT 1,
    created_at     DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_item_template_ws_name (workspace_id, name)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

INSERT INTO item_template (workspace_id, name, i18n_key, category_id, defaults_json, sort, is_system, created_at)
VALUES
    (1, 'Contract Renewal', 'item.template.contract', 1,
     JSON_OBJECT('noticePeriodDays', 60, 'autoRenew', true, 'status', 'NOT_STARTED'), 1, 1, UTC_TIMESTAMP(3)),
    (1, 'License / Permit', 'item.template.license', 2,
     JSON_OBJECT('noticePeriodDays', 45, 'autoRenew', false, 'status', 'NOT_STARTED'), 2, 1, UTC_TIMESTAMP(3)),
    (1, 'Certification', 'item.template.certification', 3,
     JSON_OBJECT('noticePeriodDays', 30, 'autoRenew', false, 'status', 'NOT_STARTED'), 3, 1, UTC_TIMESTAMP(3)),
    (1, 'Inspection', 'item.template.inspection', 4,
     JSON_OBJECT('noticePeriodDays', 14, 'autoRenew', false, 'status', 'NOT_STARTED'), 4, 1, UTC_TIMESTAMP(3)),
    (1, 'Insurance', 'item.template.insurance', 5,
     JSON_OBJECT('noticePeriodDays', 30, 'autoRenew', true, 'status', 'NOT_STARTED'), 5, 1, UTC_TIMESTAMP(3)),
    (1, 'Other', 'item.template.other', 6,
     JSON_OBJECT('noticePeriodDays', 7, 'autoRenew', false, 'status', 'NOT_STARTED'), 6, 1, UTC_TIMESTAMP(3));

INSERT INTO department (workspace_id, name, code, description, manager_user_id,
                        default_reviewer_user_id, status, created_at, updated_at)
VALUES (1, 'Finance', 'FIN', 'Contracts, insurance and renewals', 1, 1, 'ACTIVE',
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
       (1, 'People Ops', 'HR', 'Certifications and recurring training', 1, 1, 'ACTIVE',
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

-- Six demo items cover the full status and risk spectrum. Owner id 1 is the bootstrap admin.
INSERT INTO due_item (workspace_id, item_no, title, description, category_id, department_id,
                      owner_user_id, backup_owner_user_id, reviewer_user_id, status,
                      valid_from, expiry_date, action_deadline, notice_period_days, auto_renew,
                      created_by, created_at, updated_at)
VALUES
    (1, 'DT-1001', 'Northwind SaaS subscription renewal', 'Review cancellation window before auto renewal',
     1, 1, 1, NULL, 1, 'IN_PROGRESS', DATE_SUB(UTC_DATE(), INTERVAL 300 DAY),
     DATE_ADD(UTC_DATE(), INTERVAL 12 DAY), DATE_ADD(UTC_DATE(), INTERVAL 5 DAY), 7, 1, 1,
     UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
    (1, 'DT-1002', 'ISO 9001 surveillance audit', 'Prepare evidence pack for the annual audit',
     4, 2, 1, NULL, 1, 'NOT_STARTED', DATE_SUB(UTC_DATE(), INTERVAL 180 DAY),
     DATE_ADD(UTC_DATE(), INTERVAL 45 DAY), DATE_ADD(UTC_DATE(), INTERVAL 30 DAY), 15, 0, 1,
     UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
    (1, 'DT-1003', 'Fire safety certificate', 'Expired certificate needs immediate renewal',
     2, 1, 1, NULL, 1, 'IN_PROGRESS', DATE_SUB(UTC_DATE(), INTERVAL 365 DAY),
     DATE_SUB(UTC_DATE(), INTERVAL 3 DAY), DATE_SUB(UTC_DATE(), INTERVAL 10 DAY), 7, 0, 1,
     UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
    (1, 'DT-1004', 'Quarterly payroll reconciliation', 'Waiting for the reviewer to confirm the result',
     6, 1, 1, NULL, 1, 'PENDING_REVIEW', DATE_SUB(UTC_DATE(), INTERVAL 90 DAY),
     DATE_ADD(UTC_DATE(), INTERVAL 20 DAY), DATE_ADD(UTC_DATE(), INTERVAL 14 DAY), 6, 0, 1,
     UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
    (1, 'DT-1005', 'Cyber liability insurance', 'Policy archived after renewal',
     5, 1, 1, NULL, 1, 'COMPLETED', DATE_SUB(UTC_DATE(), INTERVAL 365 DAY),
     DATE_ADD(UTC_DATE(), INTERVAL 180 DAY), DATE_ADD(UTC_DATE(), INTERVAL 150 DAY), 30, 1, 1,
     UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
    (1, 'DT-1006', 'Unassigned vendor NDA', 'Owner left the team; reassignment required',
     1, 2, NULL, NULL, 1, 'NOT_STARTED', DATE_SUB(UTC_DATE(), INTERVAL 30 DAY),
     DATE_ADD(UTC_DATE(), INTERVAL 25 DAY), DATE_ADD(UTC_DATE(), INTERVAL 18 DAY), 7, 0, 1,
     UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO due_item_watcher (item_id, user_id, workspace_id, created_at)
VALUES (1, 1, 1, UTC_TIMESTAMP(3)), (4, 1, 1, UTC_TIMESTAMP(3));

INSERT INTO item_activity (workspace_id, item_id, actor_user_id, actor_name_snapshot,
                           action, before_json, after_json, remark, created_at)
VALUES (1, 1, 1, 'Workspace Admin', 'ITEM_CREATED', NULL,
        JSON_OBJECT('title', 'Northwind SaaS subscription renewal'), 'Imported from contract register',
        UTC_TIMESTAMP(3)),
       (1, 3, 1, 'Workspace Admin', 'PROGRESS_NOTE', NULL, NULL,
        'Requested the renewal quote from the vendor', UTC_TIMESTAMP(3));

INSERT INTO notification (workspace_id, user_id, type, i18n_key, payload_json,
                          is_mandatory, created_at)
VALUES (1, 1, 'DUE_SOON', 'notification.dueSoon',
        JSON_OBJECT('title', 'Northwind SaaS subscription renewal', 'itemNo', 'DT-1001',
                    'date', DATE_ADD(UTC_DATE(), INTERVAL 5 DAY)), 0, UTC_TIMESTAMP(3)),
       (1, 1, 'PENDING_REVIEW', 'notification.pendingReview',
        JSON_OBJECT('title', 'Quarterly payroll reconciliation', 'itemNo', 'DT-1004'), 0,
        UTC_TIMESTAMP(3)),
       (1, 1, 'OVERDUE', 'notification.overdue',
        JSON_OBJECT('title', 'Fire safety certificate', 'itemNo', 'DT-1003'), 1, UTC_TIMESTAMP(3));

INSERT INTO reminder_plan (workspace_id, item_id, occurrence_id, rule_id, planned_at,
                           targets_json, status, idempotency_key, created_at)
VALUES (1, 1, NULL, 1, UTC_TIMESTAMP(3), JSON_ARRAY('OWNER', 'BACKUP', 'REVIEWER'),
        'PLANNED', 'demo-plan-DT-1001-now', UTC_TIMESTAMP(3));

INSERT INTO recurrence_template (workspace_id, name, category_id, department_id, rrule,
                                 due_offset_days, default_owner_user_id, default_reviewer_user_id,
                                 must_upload_evidence, completion_instruction, status,
                                 created_at, updated_at)
VALUES (1, 'Monthly payroll reconciliation', 6, 1, 'FREQ=MONTHLY;INTERVAL=1', 14,
        1, 1, 1, 'Attach the signed reconciliation report', 'ACTIVE',
        UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO audit_log (workspace_id, actor_user_id, actor_name_snapshot, action, target_type,
                       target_id, created_at)
VALUES (1, 1, 'Workspace Admin', 'WORKSPACE_CREATED', 'WORKSPACE', '1', UTC_TIMESTAMP(3)),
       (1, 1, 'Workspace Admin', 'ITEM_CREATED', 'ITEM', 'DT-1001', UTC_TIMESTAMP(3));
