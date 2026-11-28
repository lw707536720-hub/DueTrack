package com.duetrack.web.controller;

import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.AuditWriter;
import com.duetrack.web.business.MailService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** SMTP configuration, editable mail templates and the delivery journal. */
@RestController
@RequestMapping("/api/v1")
public class MailController {

    private final Actor actor;
    private final MailService mail;
    private final AuditWriter audit;

    public MailController(Actor actor, MailService mail, AuditWriter audit) {
        this.actor = actor;
        this.mail = mail;
        this.audit = audit;
    }

    @GetMapping("/settings/mail")
    @PreAuthorize("hasAuthority('security:read')")
    public ApiResponse<Map<String, Object>> config() {
        return ApiResponse.ok(mail.configView(actor.get().workspaceId()));
    }

    @PutMapping("/settings/mail")
    @PreAuthorize("hasAuthority('security:update')")
    public ApiResponse<Map<String, Object>> save(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> result = mail.saveConfig(a.workspaceId(), body, a.userId());
        audit.record(a, "MAIL_SETTINGS_UPDATED", "WORKSPACE", String.valueOf(a.workspaceId()), null,
                Map.of("enabled", result.get("enabled"), "host", String.valueOf(result.get("host"))));
        return ApiResponse.ok(result);
    }

    @PostMapping("/settings/mail/test")
    @PreAuthorize("hasAuthority('security:update')")
    public ApiResponse<Map<String, Object>> test(@RequestBody(required = false) Map<String, Object> body) {
        Actor.Info a = actor.get();
        String recipient = body == null || body.get("to") == null ? null : String.valueOf(body.get("to"));
        Map<String, Object> result = mail.test(a.workspaceId(), recipient);
        audit.record(a, "MAIL_TEST_SENT", "WORKSPACE", String.valueOf(a.workspaceId()), null,
                Map.of("ok", result.get("ok"), "to", String.valueOf(result.get("recipient"))));
        return ApiResponse.ok(result);
    }

    @GetMapping("/mail/templates")
    @PreAuthorize("hasAuthority('security:read')")
    public ApiResponse<List<Map<String, Object>>> templates(
            @RequestParam(required = false) String event,
            @RequestParam(required = false) String locale) {
        return ApiResponse.ok(mail.templates(actor.get().workspaceId(), event, locale));
    }

    @PutMapping("/mail/templates/{id}")
    @PreAuthorize("hasAuthority('security:update')")
    public ApiResponse<Void> updateTemplate(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        mail.updateTemplate(a.workspaceId(), id, body, a.userId());
        audit.record(a, "MAIL_TEMPLATE_UPDATED", "MAIL_TEMPLATE", String.valueOf(id), null,
                Map.of("subject", String.valueOf(body.get("subject"))));
        return ApiResponse.ok(null);
    }

    @PostMapping("/mail/templates/{id}/preview")
    @PreAuthorize("hasAuthority('security:read')")
    public ApiResponse<Map<String, Object>> preview(@PathVariable Long id) {
        return ApiResponse.ok(mail.previewTemplate(actor.get().workspaceId(), id));
    }

    @GetMapping("/mail/logs")
    @PreAuthorize("hasAuthority('audit:read')")
    public ApiResponse<List<Map<String, Object>>> logs(@RequestParam Map<String, String> query) {
        Actor.Info a = actor.get();
        Map<String, Object> params = new HashMap<>();
        params.put("ws", a.workspaceId());
        params.put("result", query.get("result"));
        params.put("event", query.get("event"));
        params.put("limit", Math.min(200, Math.max(1, intValue(query.get("size"), 50))));
        params.put("offset", Math.max(0, intValue(query.get("offset"), 0)));
        return ApiResponse.ok(mail.logs(params));
    }

    private static int intValue(String value, int fallback) {
        try {
            return value == null ? fallback : Integer.parseInt(value.trim());
        } catch (RuntimeException ignored) {
            return fallback;
        }
    }
}
