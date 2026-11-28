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
