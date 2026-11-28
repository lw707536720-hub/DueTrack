package com.duetrack.web.controller;

import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.AuditWriter;
import com.duetrack.web.business.BusinessService;
import com.duetrack.web.business.ReminderMapper;
import com.duetrack.web.business.Rows;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Notifications, reminder rules, plans, delivery logs and recurring templates. */
@RestController
@RequestMapping("/api/v1")
public class ReminderController {

    private final Actor actor;
    private final BusinessService service;
    private final ReminderMapper reminder;
    private final AuditWriter audit;
    private final ObjectMapper json;

    public ReminderController(Actor actor, BusinessService service, ReminderMapper reminder,
                              AuditWriter audit, ObjectMapper json) {
        this.actor = actor;
        this.service = service;
        this.reminder = reminder;
        this.audit = audit;
        this.json = json;
    }

    // ---------------------------------------------------------------- notifications

    @GetMapping("/notifications")
    public ApiResponse<Map<String, Object>> notifications(@RequestParam Map<String, String> query) {
        Actor.Info a = actor.get();
        Map<String, Object> p = paged(query);
        // Only a literal "true" filters to unread; unread=false must not be ignored.
        if ("true".equalsIgnoreCase(query.get("unread"))) {
            p.put("unread", true);
        }
        Map<String, Object> result = new HashMap<>();
        result.put("rows", Rows.list(reminder.notifications(p)));
        result.put("unread", reminder.unreadCount(a.workspaceId(), a.userId()));
        return ApiResponse.ok(result);
    }

    @PostMapping("/notifications/read-all")
    public ApiResponse<Void> readAll() {
        Actor.Info a = actor.get();
        reminder.markAllRead(a.workspaceId(), a.userId());
        return ApiResponse.ok(null);
    }

    @PostMapping("/notifications/{id}/read")
    public ApiResponse<Void> read(@PathVariable Long id) {
        Actor.Info a = actor.get();
        if (reminder.markRead(id, a.workspaceId(), a.userId()) == 0) {
            throw new com.duetrack.common.error.BusinessException(
                    com.duetrack.common.error.ErrorCode.PERM_DENIED, null, null);
        }
        return ApiResponse.ok(null);
    }

    // ---------------------------------------------------------------- reminder rules

    @GetMapping("/reminder-rules")
    @PreAuthorize("hasAuthority('reminder:read')")
    public ApiResponse<List<Map<String, Object>>> rules() {
        return ApiResponse.ok(Rows.list(reminder.rules(actor.get().workspaceId())));
    }

    @PostMapping("/reminder-rules")
    @PreAuthorize("hasAuthority('reminder:create')")
    public ApiResponse<Void> createRule(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = ruleRow(body, a);
        reminder.insertRule(row);
        audit.record(a, "REMINDER_RULE_CREATED", "REMINDER_RULE", String.valueOf(row.get("name")), null, row);
        return ApiResponse.ok(null);
    }

    @PutMapping("/reminder-rules/{id}")
    @PreAuthorize("hasAuthority('reminder:update')")
    public ApiResponse<Void> updateRule(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = ruleRow(body, a);
        row.put("id", id);
        reminder.updateRule(row);
        audit.record(a, "REMINDER_RULE_UPDATED", "REMINDER_RULE", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/reminder-rules/{id}")
    @PreAuthorize("hasAuthority('reminder:delete')")
    public ApiResponse<Void> deleteRule(@PathVariable Long id) {
        Actor.Info a = actor.get();
        reminder.deleteRule(id, a.workspaceId());
        audit.record(a, "REMINDER_RULE_DELETED", "REMINDER_RULE", String.valueOf(id), null, null);
        return ApiResponse.ok(null);
    }

    private Map<String, Object> ruleRow(Map<String, Object> body, Actor.Info a) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("scope", body.getOrDefault("scope", "WORKSPACE"));
        row.put("scopeId", Rows.num(body.get("scopeId")) != null
                ? Rows.num(body.get("scopeId")) : a.workspaceId());
        row.put("name", body.getOrDefault("name", "Reminder rule"));
        row.put("nodes", write(body.getOrDefault("nodes", List.of(-30, -7, 0))));
        row.put("targets", write(body.getOrDefault("targets", List.of("OWNER", "BACKUP", "REVIEWER"))));
        row.put("overdueRepeatDays", body.getOrDefault("overdueRepeatDays", 0));
        row.put("channel", channel(body.get("channel")));
        row.put("isDefault", Boolean.parseBoolean(String.valueOf(body.get("isDefault"))) ? 1 : 0);
        return row;
    }

    private static String channel(Object value) {
        String text = value == null ? null : String.valueOf(value).trim().toUpperCase();
        if ("EMAIL".equals(text) || "BOTH".equals(text)) {
            return text;
        }
        return "IN_APP";
    }

    // ---------------------------------------------------------------- plans and logs

    @GetMapping("/reminder-plans")
    @PreAuthorize("hasAuthority('reminder:read')")
    public ApiResponse<List<Map<String, Object>>> plans(@RequestParam Map<String, String> query) {
        Map<String, Object> p = paged(query);
        if (query.get("itemId") != null) {
            p.put("itemId", Long.valueOf(query.get("itemId")));
        }
        return ApiResponse.ok(Rows.list(reminder.plans(p)));
    }

    @PostMapping("/reminder-plans/{id}/retry")
    @PreAuthorize("hasAuthority('reminder:update')")
    public ApiResponse<Void> retry(@PathVariable Long id) {
        Actor.Info a = actor.get();
        if (reminder.forcePlanStatus(id, a.workspaceId(), "PLANNED") == 0) {
            throw new com.duetrack.common.error.BusinessException(
                    com.duetrack.common.error.ErrorCode.PERM_DENIED, null, null);
        }
        audit.record(a, "REMINDER_PLAN_RETRIED", "REMINDER_PLAN", String.valueOf(id), null, null);
        return ApiResponse.ok(null);
    }

    @GetMapping("/reminder-logs")
    @PreAuthorize("hasAuthority('reminder:read')")
    public ApiResponse<List<Map<String, Object>>> logs(@RequestParam Map<String, String> query) {
        return ApiResponse.ok(Rows.list(reminder.logs(paged(query))));
    }

    // ---------------------------------------------------------------- recurrence

    @GetMapping("/recurring/templates")
    @PreAuthorize("hasAuthority('recurrence:read')")
    public ApiResponse<List<Map<String, Object>>> templates() {
        return ApiResponse.ok(Rows.list(reminder.recurrenceTemplates(actor.get().workspaceId())));
    }

    @PostMapping("/recurring/templates")
    @PreAuthorize("hasAuthority('recurrence:create')")
    public ApiResponse<Void> createTemplate(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = templateRow(body, a);
        reminder.insertRecurrenceTemplate(row);
        audit.record(a, "RECURRENCE_TEMPLATE_CREATED", "TEMPLATE", String.valueOf(row.get("name")), null, row);
        return ApiResponse.ok(null);
    }

    @PutMapping("/recurring/templates/{id}")
    @PreAuthorize("hasAuthority('recurrence:update')")
    public ApiResponse<Void> updateTemplate(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> current = reminder.recurrenceTemplate(id, a.workspaceId());
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        row.put("name", body.getOrDefault("name", current.get("name")));
        row.put("rrule", body.getOrDefault("rrule", current.get("rrule")));
        row.put("status", body.getOrDefault("status", "ACTIVE"));
        row.put("ownerUserId", body.containsKey("ownerUserId")
                ? Rows.num(body.get("ownerUserId")) : current.get("default_owner_user_id"));
        row.put("completionInstruction", body.getOrDefault("completionInstruction",
                current.get("completion_instruction")));
        reminder.updateRecurrenceTemplate(row);
        audit.record(a, "RECURRENCE_TEMPLATE_UPDATED", "TEMPLATE", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    @PostMapping("/recurring/templates/{id}/generate")
    @PreAuthorize("hasAuthority('recurrence:create')")
    public ApiResponse<List<Map<String, Object>>> generate(@PathVariable Long id) {
        return ApiResponse.ok(service.generateNextPeriod(id, actor.get()));
    }

    @GetMapping("/recurring/occurrences")
    @PreAuthorize("hasAuthority('recurrence:read')")
    public ApiResponse<List<Map<String, Object>>> occurrences(@RequestParam Map<String, String> query) {
        Map<String, Object> p = paged(query);
        if (query.get("templateId") != null) {
            try {
                p.put("templateId", Long.valueOf(query.get("templateId").trim()));
            } catch (NumberFormatException ignored) {
                // Ignore a malformed filter instead of failing the whole list request.
            }
        }
        return ApiResponse.ok(Rows.list(reminder.occurrences(p)));
    }

    @PostMapping("/recurring/occurrences/{id}/skip")
    @PreAuthorize("hasAuthority('recurrence:update')")
    public ApiResponse<Void> skip(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        service.updateOccurrence(id, body, actor.get(), false);
        return ApiResponse.ok(null);
    }

    @PostMapping("/recurring/occurrences/{id}/complete")
    @PreAuthorize("hasAuthority('recurrence:update')")
    public ApiResponse<Void> complete(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        service.updateOccurrence(id, body, actor.get(), true);
        return ApiResponse.ok(null);
    }

    private Map<String, Object> templateRow(Map<String, Object> body, Actor.Info a) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("name", body.getOrDefault("name", "Recurring item"));
        row.put("categoryId", Rows.num(body.get("categoryId")));
        row.put("departmentId", Rows.num(body.get("departmentId")) != null
                ? Rows.num(body.get("departmentId")) : a.departmentId());
        row.put("rrule", body.getOrDefault("rrule", "FREQ=MONTHLY;INTERVAL=1"));
        row.put("dueOffsetDays", body.getOrDefault("dueOffsetDays", 0));
        row.put("ownerUserId", Rows.num(body.get("ownerUserId")));
        row.put("reviewerUserId", Rows.num(body.get("reviewerUserId")));
        row.put("ruleId", Rows.num(body.get("ruleId")));
        row.put("mustUploadEvidence", Boolean.parseBoolean(String.valueOf(body.get("mustUploadEvidence"))) ? 1 : 0);
        row.put("completionInstruction", body.get("completionInstruction"));
        row.put("nextGenerateAt", null);
        return row;
    }

    private Map<String, Object> paged(Map<String, String> query) {
        Map<String, Object> p = service.params(actor.get(), new HashMap<>(query));
        int size = Math.min(200, Math.max(1, BusinessService.integer(query.get("size"), 50)));
        int offset = Math.max(0, BusinessService.integer(query.get("offset"), 0));
        p.put("limit", size);
        p.put("offset", offset);
        return p;
    }

    private String write(Object value) {
        try {
            if (value instanceof List<?> list) {
                List<Object> normalized = new ArrayList<>(list);
                return json.writeValueAsString(normalized);
            }
            return json.writeValueAsString(value);
        } catch (Exception ignored) {
            return "[]";
        }
    }
}
