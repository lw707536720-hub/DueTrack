package com.duetrack.platform.security;

import com.duetrack.common.permission.RoleKey;
import com.duetrack.common.tenant.TenantContext;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.ZoneId;
import java.util.List;

/** Populates the tenant context from the authenticated session and always clears it afterwards. */
@Component
public class TenantContextFilter extends OncePerRequestFilter {

    private static final String SQL = """
            SELECT u.id AS user_id, m.workspace_id AS workspace_id, m.department_id AS department_id,
                   r.role_key AS role_key, u.locale AS locale, w.timezone AS timezone
            FROM app_user u
            JOIN workspace_member m ON m.user_id = u.id AND m.status = 'ACTIVE'
            JOIN workspace_role r ON r.id = m.role_id
            JOIN workspace w ON w.id = m.workspace_id
            WHERE u.email = ? AND u.deleted_at IS NULL
            LIMIT 1
            """;

    private final JdbcTemplate jdbc;

    public TenantContextFilter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        try {
            populate();
            chain.doFilter(request, response);
        } finally {
            TenantContext.clear();
        }
    }

    private void populate() {
        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication == null || !authentication.isAuthenticated()
                    || "anonymousUser".equals(authentication.getPrincipal())) {
                return;
            }
            List<TenantContext.Tenant> tenants = jdbc.query(SQL, (rs, rowNum) -> new TenantContext.Tenant(
                    rs.getLong("user_id"),
                    rs.getLong("workspace_id"),
                    (Long) rs.getObject("department_id"),
                    RoleKey.valueOf(rs.getString("role_key")),
                    rs.getString("locale") == null ? "en" : rs.getString("locale"),
                    ZoneId.of(rs.getString("timezone") == null ? "UTC" : rs.getString("timezone"))),
                    authentication.getName());
            if (!tenants.isEmpty()) {
                TenantContext.set(tenants.getFirst());
            }
        } catch (RuntimeException ignored) {
            // The business layer resolves the actor again; a missing context must not break reads.
        }
    }
}
