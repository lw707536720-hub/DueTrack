package com.duetrack.web.business;

import com.duetrack.auth.api.MeResponse;
import com.duetrack.auth.application.MeService;
import com.duetrack.common.permission.RoleKey;
import com.duetrack.common.tenant.TenantContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.time.ZoneId;
import java.util.List;

/** Resolves the current actor from the authenticated session and populates the tenant context. */
@Component
public class Actor {

    /** Session attribute holding the workspace chosen by the switcher. */
    public static final String WORKSPACE_ATTRIBUTE = "dt.workspaceId";

    public record Info(Long userId, String name, String email, Long workspaceId,
                       String workspaceTimezone, String dateFormat, Long departmentId,
                       String roleKey, String dataScope, String locale, List<String> permissions) {

        public boolean can(String code) {
            return permissions.contains(code);
        }

        /** SQL predicate fragment. Built from session values only, never from request input. */
        public String scope() {
            return switch (dataScope == null ? "SELF" : dataScope) {
                case "WORKSPACE" -> "";
                case "DEPARTMENT" -> departmentId == null
                        ? " AND 1 = 0"
                        : " AND i.department_id = " + departmentId;
                default -> " AND (i.owner_user_id = " + userId
                        + " OR i.backup_owner_user_id = " + userId
                        + " OR i.reviewer_user_id = " + userId
                        + " OR i.id IN (SELECT item_id FROM due_item_watcher WHERE user_id = " + userId + "))";
            };
        }
    }

    private final MeService meService;
    private final CoreMapper coreMapper;
    private final HttpServletRequest request;

    public Actor(MeService meService, CoreMapper coreMapper, HttpServletRequest request) {
        this.meService = meService;
        this.coreMapper = coreMapper;
        this.request = request;
    }

    private Long selectedWorkspace() {
        try {
            HttpSession session = request.getSession(false);
            Object value = session == null ? null : session.getAttribute(WORKSPACE_ATTRIBUTE);
            return value instanceof Long id ? id : null;
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    public Info get() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        MeResponse me = meService.current(authentication, selectedWorkspace());
        Long departmentId = coreMapper.departmentIdOf(me.workspaceId(), me.userId());
        Info info = new Info(me.userId(), me.displayName(), me.email(), me.workspaceId(),
                me.workspaceTimezone(), "YYYY-MM-DD", departmentId, me.roleKey(), me.dataScope(),
                me.locale(), me.permissions());
        try {
            TenantContext.set(new TenantContext.Tenant(info.userId(), info.workspaceId(),
                    departmentId, RoleKey.valueOf(me.roleKey()),
                    info.locale() == null ? "en" : info.locale(),
                    ZoneId.of(me.workspaceTimezone() == null ? "UTC" : me.workspaceTimezone())));
        } catch (RuntimeException ignored) {
            // Invalid legacy role or zone must not break reads; the SQL scope still applies.
        }
        return info;
    }

    public ZoneId zone() {
        try {
            return ZoneId.of(get().workspaceTimezone());
        } catch (RuntimeException ignored) {
            return ZoneOffsetUtc();
        }
    }

    private ZoneId ZoneOffsetUtc() {
        return ZoneId.of("UTC");
    }
}
