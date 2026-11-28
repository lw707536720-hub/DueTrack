package com.duetrack.web.business;

import com.duetrack.common.audit.AuditEvent;
import com.duetrack.platform.web.TraceIdFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.MDC;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/** Persists audit events published by the platform aspect, security handlers and business code. */
@Component
public class AuditWriter {

    private final MiscMapper mapper;
    private final ObjectMapper json;

    public AuditWriter(MiscMapper mapper, ObjectMapper json) {
        this.mapper = mapper;
        this.json = json;
    }

    @EventListener
    public void onEvent(AuditEvent event) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", event.workspaceId());
        row.put("actorId", event.actorUserId());
        row.put("actorName", event.actorNameSnapshot());
        row.put("action", event.action());
        row.put("targetType", event.targetType());
        row.put("targetId", event.targetId());
        row.put("beforeJson", event.beforeJson());
        row.put("afterJson", event.afterJson());
        row.put("ip", event.ip());
        row.put("userAgent", event.userAgent());
        row.put("traceId", event.traceId());
        mapper.insertAudit(row);
    }

    /** Records a business action with an actor snapshot that survives account deletion. */
    public void record(Actor.Info actor, String action, String targetType, String targetId,
                       Object before, Object after) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", actor.workspaceId());
        row.put("actorId", actor.userId());
        row.put("actorName", actor.name());
        row.put("action", action);
        row.put("targetType", targetType);
        row.put("targetId", targetId);
        row.put("beforeJson", before == null ? null : write(before));
        row.put("afterJson", after == null ? null : write(after));
        row.put("traceId", MDC.get(TraceIdFilter.TRACE_ID));
        mapper.insertAudit(row);
    }

    /** Records a scheduler action without an authenticated actor. */
    public void system(Long workspaceId, String action, String targetType, String targetId) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", workspaceId);
        row.put("actorId", null);
        row.put("actorName", "system");
        row.put("action", action);
        row.put("targetType", targetType);
        row.put("targetId", targetId);
        mapper.insertAudit(row);
    }

    public String write(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (Exception failure) {
            org.slf4j.LoggerFactory.getLogger(AuditWriter.class)
                    .warn("Could not serialize audit payload trace={}", MDC.get(TraceIdFilter.TRACE_ID), failure);
            return "{}";
        }
    }

    public Instant now() {
        return Instant.now();
    }
}
