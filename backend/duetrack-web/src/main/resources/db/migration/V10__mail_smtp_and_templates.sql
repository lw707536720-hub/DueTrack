-- Outbound SMTP configuration, editable mail templates and the delivery journal.
-- Passwords are stored as AES-GCM ciphertext produced by the application; the key never
-- lives in the database.

CREATE TABLE mail_config
(
    workspace_id    BIGINT       NOT NULL,
    enabled         TINYINT(1)   NOT NULL DEFAULT 0,
    host            VARCHAR(255) NULL,
    port            INT          NOT NULL DEFAULT 587,
    security        VARCHAR(20)  NOT NULL DEFAULT 'STARTTLS' COMMENT 'NONE / STARTTLS / SSL',
    username        VARCHAR(255) NULL,
    password_cipher VARCHAR(1024) NULL COMMENT 'AES-GCM payload, never the plain password',
    from_address    VARCHAR(255) NULL,
    from_name       VARCHAR(120) NULL,
    reply_to        VARCHAR(255) NULL,
    app_base_url    VARCHAR(255) NULL COMMENT 'Used for {link} in templates',
    updated_by      BIGINT       NULL,
    updated_at      DATETIME(3)  NOT NULL,
    PRIMARY KEY (workspace_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE mail_template
(
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT      NOT NULL,
    event       VARCHAR(40)  NOT NULL COMMENT 'REMINDER / OVERDUE / NEW_ASSIGNMENT / ...',
    locale      VARCHAR(10)  NOT NULL COMMENT 'en / zh-CN',
    subject     VARCHAR(255) NOT NULL,
    body_html   MEDIUMTEXT   NOT NULL,
    enabled     TINYINT(1)   NOT NULL DEFAULT 1,
    updated_by  BIGINT       NULL,
    updated_at  DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_mail_template (workspace_id, event, locale)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE mail_log
(
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    workspace_id   BIGINT       NOT NULL,
    event          VARCHAR(40)  NOT NULL,
    locale         VARCHAR(10)  NULL,
    recipient      VARCHAR(255) NOT NULL,
    subject        VARCHAR(255) NULL,
    result         VARCHAR(20)  NOT NULL COMMENT 'SENT / FAILED / SKIPPED',
    error_msg      VARCHAR(1000) NULL,
    item_id        BIGINT       NULL,
    created_at     DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    KEY idx_mail_log_ws (workspace_id, created_at),
    KEY idx_mail_log_result (workspace_id, result)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

INSERT INTO mail_template (workspace_id, event, locale, subject, body_html, enabled, updated_at)
VALUES
(1, 'REMINDER', 'en', '[DueTrack] {itemNo} is due on {deadline}',
 '<p>Hello,</p><p><strong>{title}</strong> ({itemNo}) is due on <strong>{deadline}</strong>.</p><p>Owner: {owner}<br/>Risk: {risk}<br/>Workspace: {workspace}</p><p><a href="{link}">Open the item in DueTrack</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'REMINDER', 'zh-CN', '【DueTrack】{itemNo} 将于 {deadline} 到期',
 '<p>您好：</p><p><strong>{title}</strong>（{itemNo}）将于 <strong>{deadline}</strong> 到期。</p><p>负责人：{owner}<br/>风险：{risk}<br/>工作区：{workspace}</p><p><a href="{link}">在 DueTrack 中打开</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'OVERDUE', 'en', '[DueTrack] {itemNo} is overdue',
 '<p>Hello,</p><p><strong>{title}</strong> ({itemNo}) passed its deadline <strong>{deadline}</strong> and is still open.</p><p>Owner: {owner}<br/>Risk: {risk}</p><p><a href="{link}">Open the item in DueTrack</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'OVERDUE', 'zh-CN', '【DueTrack】{itemNo} 已逾期',
 '<p>您好：</p><p><strong>{title}</strong>（{itemNo}）已超过截止日期 <strong>{deadline}</strong>，目前仍未完成。</p><p>负责人：{owner}<br/>风险：{risk}</p><p><a href="{link}">在 DueTrack 中打开</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'NEW_ASSIGNMENT', 'en', '[DueTrack] You have been assigned {itemNo}',
 '<p>Hello,</p><p>You are now the owner of <strong>{title}</strong> ({itemNo}), due on {deadline}.</p><p><a href="{link}">Open the item in DueTrack</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'NEW_ASSIGNMENT', 'zh-CN', '【DueTrack】您被指派了 {itemNo}',
 '<p>您好：</p><p>您已成为 <strong>{title}</strong>（{itemNo}）的负责人，截止日期 {deadline}。</p><p><a href="{link}">在 DueTrack 中打开</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'PENDING_REVIEW', 'en', '[DueTrack] {itemNo} is waiting for your confirmation',
 '<p>Hello,</p><p><strong>{title}</strong> ({itemNo}) was submitted and is waiting for your confirmation.</p><p>Owner: {owner}</p><p><a href="{link}">Open the item in DueTrack</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'PENDING_REVIEW', 'zh-CN', '【DueTrack】{itemNo} 等待您确认',
 '<p>您好：</p><p><strong>{title}</strong>（{itemNo}）已提交完成，等待您确认。</p><p>负责人：{owner}</p><p><a href="{link}">在 DueTrack 中打开</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'EXTENSION_REQUESTED', 'en', '[DueTrack] Extension requested for {itemNo}',
 '<p>Hello,</p><p>An extension was requested for <strong>{title}</strong> ({itemNo}). Current deadline: {deadline}.</p><p><a href="{link}">Review the request in DueTrack</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'EXTENSION_REQUESTED', 'zh-CN', '【DueTrack】{itemNo} 提交了延期申请',
 '<p>您好：</p><p><strong>{title}</strong>（{itemNo}）提交了延期申请，当前截止日期 {deadline}。</p><p><a href="{link}">在 DueTrack 中审批</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'EXTENSION_APPROVED', 'en', '[DueTrack] Extension approved for {itemNo}',
 '<p>Hello,</p><p>The extension for <strong>{title}</strong> ({itemNo}) was approved. The new deadline is {deadline}.</p><p><a href="{link}">Open the item in DueTrack</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'EXTENSION_APPROVED', 'zh-CN', '【DueTrack】{itemNo} 的延期已批准',
 '<p>您好：</p><p><strong>{title}</strong>（{itemNo}）的延期申请已批准，新的截止日期为 {deadline}。</p><p><a href="{link}">在 DueTrack 中打开</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'EXTENSION_REJECTED', 'en', '[DueTrack] Extension rejected for {itemNo}',
 '<p>Hello,</p><p>The extension for <strong>{title}</strong> ({itemNo}) was rejected. The deadline stays {deadline}.</p><p><a href="{link}">Open the item in DueTrack</a></p>',
 1, UTC_TIMESTAMP(3)),
(1, 'EXTENSION_REJECTED', 'zh-CN', '【DueTrack】{itemNo} 的延期被拒绝',
 '<p>您好：</p><p><strong>{title}</strong>（{itemNo}）的延期申请被拒绝，截止日期仍为 {deadline}。</p><p><a href="{link}">在 DueTrack 中打开</a></p>',
 1, UTC_TIMESTAMP(3));

ALTER TABLE reminder_rule
    MODIFY COLUMN channel VARCHAR(30) NOT NULL DEFAULT 'IN_APP'
        COMMENT 'IN_APP / EMAIL / BOTH';
