package com.duetrack.web.controller;

import com.duetrack.auth.api.UserAccount;
import com.duetrack.auth.infrastructure.AppUserMapper;
import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.AuditWriter;
import com.duetrack.web.business.CoreMapper;
import com.duetrack.web.business.MiscMapper;
import com.duetrack.web.business.Rows;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Workspace, security, personal account and CSV task history. */
@RestController
@RequestMapping("/api/v1")
public class SettingsController {

    private final Actor actor;
    private final CoreMapper core;
    private final MiscMapper misc;
    private final AuditWriter audit;
    private final ObjectMapper json;
    private final PasswordEncoder encoder;
    private final AppUserMapper users;

    public SettingsController(Actor actor, CoreMapper core, MiscMapper misc, AuditWriter audit,
                              ObjectMapper json, PasswordEncoder encoder, AppUserMapper users) {
        this.actor = actor;
        this.core = core;
        this.misc = misc;
        this.audit = audit;
        this.json = json;
        this.encoder = encoder;
        this.users = users;
    }

    @GetMapping("/settings/workspace")
    public ApiResponse<Map<String, Object>> workspace() {
        return ApiResponse.ok(Rows.one(core.workspace(actor.get().workspaceId())));
    }

    @PutMapping("/settings/workspace")
    @PreAuthorize("hasAuthority('workspace:update')")
    public ApiResponse<Map<String, Object>> updateWorkspace(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> current = core.workspace(a.workspaceId());
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("name", body.getOrDefault("name", current.get("name")));
        String timezone = String.valueOf(body.getOrDefault("timezone", current.get("timezone")));
        try {
            java.time.ZoneId.of(timezone);
        } catch (RuntimeException invalid) {
            throw new com.duetrack.common.error.BusinessException(
                    com.duetrack.common.error.ErrorCode.VALIDATION_FAILED,
                    java.util.Map.of("field", "timezone"), null);
        }
        row.put("timezone", timezone);
        row.put("locale", body.getOrDefault("locale", current.get("locale")));
        row.put("dateFormat", body.getOrDefault("dateFormat", current.get("date_format")));
        row.put("weekStart", body.getOrDefault("weekStart", current.get("week_start")));
        row.put("mode", body.getOrDefault("mode", current.get("mode")));
        core.updateWorkspace(row);
        audit.record(a, "WORKSPACE_UPDATED", "WORKSPACE", String.valueOf(a.workspaceId()), current, row);
        return ApiResponse.ok(Rows.one(core.workspace(a.workspaceId())));
    }

    @GetMapping("/settings/security")
    @PreAuthorize("hasAuthority('security:read')")
    public ApiResponse<Map<String, Object>> security() {
        Actor.Info a = actor.get();
        Map<String, Object> row = core.settings(a.workspaceId());
        if (row == null || row.isEmpty()) {
            return ApiResponse.ok(Map.of());
        }
        try {
            Object value = Rows.scalar(row.get("settings_json"));
            return ApiResponse.ok(json.readValue(String.valueOf(value), new TypeReference<>() {
            }));
        } catch (Exception ignored) {
            return ApiResponse.ok(Map.of());
        }
    }

    @PutMapping("/settings/security")
    @PreAuthorize("hasAuthority('security:update')")
    public ApiResponse<Map<String, Object>> updateSecurity(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        try {
            core.updateSettings(Map.of("ws", a.workspaceId(), "json", json.writeValueAsString(body),
                    "actorId", a.userId()));
        } catch (Exception failure) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "settings"), null);
        }
        audit.record(a, "SECURITY_SETTINGS_UPDATED", "WORKSPACE", String.valueOf(a.workspaceId()), null, body);
        return ApiResponse.ok(body);
    }

    @GetMapping("/account")
    public ApiResponse<Map<String, Object>> account() {
        Actor.Info a = actor.get();
        Map<String, Object> row = Rows.one(core.userById(a.userId()));
        row.remove("passwordHash");
        row.put("workspace", Rows.one(core.workspace(a.workspaceId())));
        return ApiResponse.ok(row);
    }

    @PutMapping("/account")
    @PreAuthorize("hasAuthority('account:update')")
    public ApiResponse<Map<String, Object>> updateAccount(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = new HashMap<>();
        row.put("id", a.userId());
        for (String key : List.of("displayName", "locale", "timezone", "email")) {
            if (body.containsKey(key)) {
                if ("timezone".equals(key)) {
                    try {
                        java.time.ZoneId.of(String.valueOf(body.get(key)));
                    } catch (RuntimeException invalid) {
                        throw new com.duetrack.common.error.BusinessException(
                                com.duetrack.common.error.ErrorCode.VALIDATION_FAILED,
                                java.util.Map.of("field", "timezone"), null);
                    }
                }
                row.put(key, body.get(key));
            }
        }
        core.updateUser(row);
        audit.record(a, "ACCOUNT_UPDATED", "USER", String.valueOf(a.userId()), null, row);
        return account();
    }

    @PostMapping("/account/password")
    @PreAuthorize("hasAuthority('account:update')")
    public ApiResponse<Void> changePassword(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        UserAccount account = users.findByEmail(a.email());
        String oldPassword = String.valueOf(body.get("oldPassword"));
        String newPassword = String.valueOf(body.get("newPassword"));
        if (account == null || !encoder.matches(oldPassword, account.getPasswordHash())) {
            throw new BusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS);
        }
        if (newPassword.length() < 12) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "newPassword"), null);
        }
        core.updateUser(Map.of("id", a.userId(), "passwordHash", encoder.encode(newPassword)));
        audit.record(a, "PASSWORD_CHANGED", "USER", String.valueOf(a.userId()), null, null);
        return ApiResponse.ok(null);
    }

    @GetMapping("/import/tasks")
    @PreAuthorize("hasAuthority('import:read')")
    public ApiResponse<List<Map<String, Object>>> importTasks() {
        return ApiResponse.ok(Rows.list(misc.importTasks(actor.get().workspaceId())));
    }

    @GetMapping("/export/tasks")
    @PreAuthorize("hasAuthority('export:read')")
    public ApiResponse<List<Map<String, Object>>> exportTasks() {
        return ApiResponse.ok(Rows.list(misc.exportTasks(actor.get().workspaceId())));
    }
}
