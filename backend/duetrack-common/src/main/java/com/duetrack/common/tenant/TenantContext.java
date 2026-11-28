package com.duetrack.common.tenant;

import com.duetrack.common.permission.RoleKey;

import java.time.ZoneId;
import java.util.Optional;

/**
 * Request-scoped tenant and actor context.
 *
 * <p>The filter populates it exclusively from the authenticated session. Request parameters
 * named workspaceId or role are never trusted. Every entry point, including Quartz jobs,
 * must clear the context in a finally block.
 */
public final class TenantContext {

    /** Immutable snapshot of the current actor and its workspace context. */
    public record Tenant(
            Long userId,
            Long workspaceId,
            Long departmentId,
            RoleKey role,
            String locale,
            ZoneId workspaceZone) {
    }

    private static final ThreadLocal<Tenant> HOLDER = new ThreadLocal<>();

    private TenantContext() {
    }

    public static void set(Tenant tenant) {
        HOLDER.set(tenant);
    }

    public static Optional<Tenant> get() {
        return Optional.ofNullable(HOLDER.get());
    }

    public static void clear() {
        HOLDER.remove();
    }
}
