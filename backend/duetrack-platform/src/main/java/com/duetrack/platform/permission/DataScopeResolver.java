package com.duetrack.platform.permission;

import com.duetrack.common.permission.DataScope;
import com.duetrack.common.permission.RoleKey;
import com.duetrack.common.tenant.TenantContext;
import org.springframework.stereotype.Component;

/**
 * Resolves the effective data scope from the session context.
 *
 * <p>The result is consumed by the MyBatis interceptor, which appends workspace, department
 * and ownership predicates. Without a tenant context the narrowest scope is returned.
 */
@Component
public class DataScopeResolver {

    public DataScope resolve() {
        return TenantContext.get()
                .map(tenant -> switch (tenant.role() == null ? RoleKey.VIEWER : tenant.role()) {
                    case WORKSPACE_ADMIN -> DataScope.WORKSPACE;
                    case DEPT_MANAGER -> DataScope.DEPARTMENT;
                    case MEMBER -> DataScope.SELF;
                    case VIEWER -> DataScope.GRANTED;
                })
                .orElse(DataScope.SELF);
    }
}
