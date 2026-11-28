package com.duetrack.web.controller;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.AuditWriter;
import com.duetrack.web.business.BusinessService;
import com.duetrack.web.business.CoreMapper;
import com.duetrack.web.business.MiscMapper;
import com.duetrack.web.business.PasswordResetService;
import com.duetrack.web.business.ReminderMapper;
import com.duetrack.web.business.Rows;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Organization, users, members, roles, categories, audit log and responsibility handover. */
@RestController
@RequestMapping("/api/v1")
public class OrgController {

    private final Actor actor;
    private final CoreMapper core;
    private final MiscMapper misc;
    private final ReminderMapper reminder;
    private final BusinessService service;
    private final AuditWriter audit;
    private final PasswordEncoder encoder;
    private final PasswordResetService resetLinks;

    public OrgController(Actor actor, CoreMapper core, MiscMapper misc, ReminderMapper reminder,
                         BusinessService service, AuditWriter audit, PasswordEncoder encoder,
                         PasswordResetService resetLinks) {
        this.actor = actor;
        this.core = core;
        this.misc = misc;
        this.reminder = reminder;
        this.service = service;
        this.audit = audit;
        this.encoder = encoder;
        this.resetLinks = resetLinks;
    }

    // ---------------------------------------------------------------- departments

    @GetMapping("/departments")
    @PreAuthorize("hasAuthority('department:read')")
    public ApiResponse<List<Map<String, Object>>> departments(@RequestParam Map<String, String> query) {
        Actor.Info a = actor.get();
        Map<String, Object> p = service.params(a, new HashMap<>(query));
        return ApiResponse.ok(Rows.list(core.departments(p)));
    }

    @PostMapping("/departments")
    @PreAuthorize("hasAuthority('department:create')")
    public ApiResponse<Map<String, Object>> createDepartment(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("name", required(body, "name"));
        row.put("code", body.getOrDefault("code", row.get("name")));
        row.put("description", body.get("description"));
        row.put("managerUserId", Rows.num(body.get("managerUserId")));
        row.put("defaultReviewerUserId", Rows.num(body.get("defaultReviewerUserId")));
        core.insertDepartment(row);
        audit.record(a, "DEPARTMENT_CREATED", "DEPARTMENT", String.valueOf(row.get("name")), null, row);
        return ApiResponse.ok(Map.of("name", row.get("name")));
    }

    @PutMapping("/departments/{id}")
    @PreAuthorize("hasAuthority('department:update')")
    public ApiResponse<Void> updateDepartment(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        row.put("name", required(body, "name"));
        row.put("code", body.getOrDefault("code", body.get("name")));
        row.put("description", body.get("description"));
        row.put("managerUserId", Rows.num(body.get("managerUserId")));
        row.put("defaultReviewerUserId", Rows.num(body.get("defaultReviewerUserId")));
        row.put("status", body.getOrDefault("status", "ACTIVE"));
        core.updateDepartment(row);
        audit.record(a, "DEPARTMENT_UPDATED", "DEPARTMENT", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    // ---------------------------------------------------------------- users and members

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('user:read')")
    public ApiResponse<List<Map<String, Object>>> users(@RequestParam Map<String, String> query) {
        Actor.Info a = actor.get();
        return ApiResponse.ok(Rows.list(core.users(service.params(a, new HashMap<>(query)))));
    }

    @PostMapping("/users")
    @PreAuthorize("hasAuthority('user:create')")
    public ApiResponse<Map<String, Object>> createUser(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> result = createAccount(body, a);
        audit.record(a, "USER_CREATED", "USER", String.valueOf(result.get("userId")), null, body);
        return ApiResponse.ok(result);
    }

    @PutMapping("/users/{id}")
    @PreAuthorize("hasAuthority('user:update')")
    public ApiResponse<Void> updateUser(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        copy(row, body, "displayName", "email", "status", "locale", "timezone");
        if (body.containsKey("unlock")) {
            row.put("unlock", true);
            row.put("status", "ACTIVE");
        }
        if (body.get("password") != null) {
            row.put("passwordHash", encoder.encode(String.valueOf(body.get("password"))));
        }
        core.updateUser(row);
        audit.record(a, "USER_UPDATED", "USER", String.valueOf(id), null, row.keySet());
        return ApiResponse.ok(null);
    }

    @PostMapping("/users/{id}/password")
    @PreAuthorize("hasAuthority('user:update')")
    public ApiResponse<Void> resetPassword(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        String password = String.valueOf(body.get("password"));
        if (password.length() < 12) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "password"), null);
        }
        core.updateUser(Map.of("id", id, "passwordHash", encoder.encode(password)));
        audit.record(actor.get(), "USER_PASSWORD_RESET", "USER", String.valueOf(id), null, null);
        return ApiResponse.ok(null);
    }

    @GetMapping("/members")
    @PreAuthorize("hasAuthority('member:read')")
    public ApiResponse<List<Map<String, Object>>> members() {
        Actor.Info a = actor.get();
        return ApiResponse.ok(Rows.list(core.members(service.params(a, null))));
    }

    @PostMapping("/members")
    @PreAuthorize("hasAuthority('member:create')")
    public ApiResponse<Map<String, Object>> invite(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> result = createAccount(body, a);
        audit.record(a, "MEMBER_INVITED", "MEMBER", String.valueOf(result.get("userId")), null, body);
        return ApiResponse.ok(result);
    }

    /**
     * Invitation link for an invited member. Redeeming it sets the password and flips both the
     * account and the membership to ACTIVE, so the initial password never has to be transferred.
     */
    @PostMapping("/members/{userId}/invite-link")
    @PreAuthorize("hasAuthority('member:create')")
    public ApiResponse<Map<String, Object>> inviteLink(@PathVariable Long userId) {
        Actor.Info a = actor.get();
        Map<String, Object> result = resetLinks.issue(userId, a, "MEMBER_INVITE_LINK_CREATED");
        return ApiResponse.ok(result);
    }

    @Transactional
    protected Map<String, Object> createAccount(Map<String, Object> body, Actor.Info a) {
        String email = String.valueOf(required(body, "email"));
        if (core.userIdByEmail(email) != null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "email"), null);
        }
        String password = body.get("password") == null
                ? UUID.randomUUID().toString().substring(0, 8) + "Aa1!"
                : String.valueOf(body.get("password"));
        Map<String, Object> user = new HashMap<>();
        user.put("email", email);
        user.put("displayName", body.getOrDefault("displayName", email.split("@")[0]));
        user.put("passwordHash", encoder.encode(password));
        user.put("status", body.getOrDefault("status", "ACTIVE"));
        user.put("locale", body.getOrDefault("locale", "en"));
        user.put("timezone", body.getOrDefault("timezone", a.workspaceTimezone()));
        core.insertUser(user);
        Long userId = core.userIdByEmail(email);
        Map<String, Object> member = new HashMap<>();
        member.put("ws", a.workspaceId());
        member.put("userId", userId);
        member.put("departmentId", Rows.num(body.get("departmentId")));
        member.put("roleId", Rows.num(body.get("roleId")) != null
                ? Rows.num(body.get("roleId")) : defaultRoleId(a.workspaceId()));
        member.put("actorId", a.userId());
        core.insertMember(member);
        return Map.of("userId", userId, "initialPassword", password);
    }

    private Long defaultRoleId(Long workspaceId) {
        for (Map<String, Object> role : core.roles(workspaceId)) {
            if ("MEMBER".equals(Rows.str(role.get("role_key")))) {
                return Rows.num(role.get("id"));
            }
        }
        return 3L;
    }

    @PutMapping("/members/{id}")
    @PreAuthorize("hasAuthority('member:update')")
    public ApiResponse<Void> updateMember(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> current = findMember(a, id);
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        row.put("departmentId", body.containsKey("departmentId")
                ? Rows.num(body.get("departmentId")) : current.get("department_id"));
        row.put("roleId", body.containsKey("roleId") ? Rows.num(body.get("roleId")) : current.get("role_id"));
        row.put("status", body.getOrDefault("status", "ACTIVE"));
        core.updateMember(row);
        audit.record(a, "MEMBER_UPDATED", "MEMBER", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/members/{id}")
    @PreAuthorize("hasAuthority('member:delete')")
    public ApiResponse<Void> removeMember(@PathVariable Long id) {
        Actor.Info a = actor.get();
        Map<String, Object> current = findMember(a, id);
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        row.put("departmentId", current.get("department_id"));
        row.put("roleId", current.get("role_id"));
        row.put("status", "REMOVED");
        core.updateMember(row);
        List<Map<String, Object>> owned = reminder.itemsOwnedBy(a.workspaceId(), Rows.num(current.get("user_id")));
        for (Map<String, Object> item : owned) {
            Map<String, Object> update = new HashMap<>();
            update.put("id", Rows.num(item.get("id")));
            update.put("ws", a.workspaceId());
            update.put("hasOwner", true);
            update.put("ownerUserId", null);
            core.updateItem(update);
        }
        audit.record(a, "MEMBER_REMOVED", "MEMBER", String.valueOf(id), null, owned.size());
        return ApiResponse.ok(null);
    }

    private Map<String, Object> findMember(Actor.Info a, Long id) {
        for (Map<String, Object> row : core.members(service.params(a, null))) {
            if (id.equals(Rows.num(row.get("id")))) {
                return row;
            }
        }
        throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "id"), null);
    }

    // ---------------------------------------------------------------- roles

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('role:read')")
    public ApiResponse<List<Map<String, Object>>> roles() {
        Actor.Info a = actor.get();
        List<Map<String, Object>> rows = Rows.list(core.roles(a.workspaceId()));
        for (Map<String, Object> role : rows) {
            role.put("permissions", core.rolePermissions(Rows.num(role.get("id"))));
        }
        return ApiResponse.ok(rows);
    }

    @PutMapping("/roles/{id}/permissions")
    @PreAuthorize("hasAuthority('role:update')")
    @Transactional
    public ApiResponse<Void> savePermissions(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        List<String> codes = new ArrayList<>();
        if (body.get("codes") instanceof List<?> list) {
            for (Object code : list) {
                codes.add(String.valueOf(code));
            }
        }
        int removed = core.deleteRolePermissions(id, a.workspaceId());
        if (removed == 0 && !codes.isEmpty()) {
            throw new org.springframework.security.access.AccessDeniedException("ROLE_WORKSPACE_MISMATCH");
        }
        for (String code : codes) {
            core.insertRolePermission(id, code, a.workspaceId());
        }
        audit.record(a, "ROLE_PERMISSIONS_UPDATED", "ROLE", String.valueOf(id), null, codes);
        return ApiResponse.ok(null);
    }

    @PutMapping("/roles/{id}/export")
    @PreAuthorize("hasAuthority('role:update')")
    public ApiResponse<Void> saveExport(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        int allowed = Boolean.parseBoolean(String.valueOf(body.get("allowed"))) ? 1 : 0;
        core.updateRoleExport(id, a.workspaceId(), allowed);
        audit.record(a, "ROLE_EXPORT_UPDATED", "ROLE", String.valueOf(id), null, allowed);
        return ApiResponse.ok(null);
    }

    // ---------------------------------------------------------------- dictionaries and audit

    @PostMapping("/categories")
    @PreAuthorize("hasAuthority('item:create')")
    public ApiResponse<Void> addCategory(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        core.insertCategory(Map.of("ws", a.workspaceId(), "name", required(body, "name"),
                "color", body.getOrDefault("color", "#64748b"), "sort", body.getOrDefault("sort", 50)));
        return ApiResponse.ok(null);
    }

    @PostMapping("/tags")
    @PreAuthorize("hasAuthority('item:create')")
    public ApiResponse<Void> addTag(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        core.insertTag(Map.of("ws", a.workspaceId(), "name", required(body, "name")));
        return ApiResponse.ok(null);
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAuthority('audit:read')")
    public ApiResponse<List<Map<String, Object>>> auditLogs(@RequestParam Map<String, String> query) {
        Actor.Info a = actor.get();
        Map<String, Object> p = service.params(a, new HashMap<>(query));
        p.put("limit", Math.min(200, Math.max(1, BusinessService.integer(query.get("size"), 50))));
        p.put("offset", Math.max(0, BusinessService.integer(query.get("offset"), 0)));
        return ApiResponse.ok(Rows.list(misc.audits(p)));
    }

    // ---------------------------------------------------------------- handover

    @GetMapping("/users/{id}/items")
    @PreAuthorize("hasAuthority('handover:read')")
    public ApiResponse<List<Map<String, Object>>> userItems(@PathVariable Long id) {
        Actor.Info a = actor.get();
        return ApiResponse.ok(Rows.list(reminder.itemsOwnedBy(a.workspaceId(), id)));
    }

    @GetMapping("/handovers")
    @PreAuthorize("hasAuthority('handover:read')")
    public ApiResponse<List<Map<String, Object>>> handovers() {
        return ApiResponse.ok(Rows.list(misc.handovers(actor.get().workspaceId())));
    }

    @GetMapping("/handovers/{id}/items")
    @PreAuthorize("hasAuthority('handover:read')")
    public ApiResponse<List<Map<String, Object>>> handoverItems(@PathVariable Long id) {
        return ApiResponse.ok(Rows.list(misc.handoverItems(id, actor.get().workspaceId())));
    }

    @PostMapping("/handovers")
    @PreAuthorize("hasAuthority('handover:create')")
    public ApiResponse<Map<String, Object>> handover(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.handover(body, actor.get()));
    }

    private String required(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null || String.valueOf(value).isBlank()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", field), null);
        }
        return String.valueOf(value);
    }

    private void copy(Map<String, Object> target, Map<String, Object> source, String... keys) {
        for (String key : keys) {
            if (source.containsKey(key)) {
                target.put(key, source.get(key));
            }
        }
    }
}
