package com.duetrack.common.audit;

import java.time.Instant;

/**
 * Language-neutral user action record.
 *
 * <p>Audit storage keeps enum codes and raw values only; translated sentences are never
 * persisted. {@code actorNameSnapshot} keeps the display name readable after an account is
 * deleted, as required by the GDPR and audit rules in the PRD.
 */
public record AuditEvent(
        Long actorUserId,
        String actorNameSnapshot,
        Long workspaceId,
        String action,
        String targetType,
        String targetId,
        String beforeJson,
        String afterJson,
        String ip,
        String userAgent,
        String traceId,
        Instant occurredAt,
        boolean success,
        String errorCode) {

    /** Creates a denied-action event for permission rejections and failed logins. */
    public static AuditEvent denied(Long workspaceId, String action, String targetId,
                                    String ip, String traceId, String errorCode) {
        return new AuditEvent(null, "system", workspaceId, action, "SECURITY", targetId,
                null, null, ip, null, traceId, Instant.now(), false, errorCode);
    }
}
