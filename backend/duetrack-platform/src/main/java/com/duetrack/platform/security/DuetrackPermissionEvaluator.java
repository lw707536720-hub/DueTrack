package com.duetrack.platform.security;

import com.duetrack.common.audit.AuditEvent;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.tenant.TenantContext;
import com.duetrack.platform.web.TraceIdFilter;
import org.slf4j.MDC;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.PermissionEvaluator;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Component;

import java.io.Serializable;

/** Object level authorization backed by the permission codes loaded into the session. */
@Component
public class DuetrackPermissionEvaluator implements PermissionEvaluator {

    private final ApplicationEventPublisher publisher;

    public DuetrackPermissionEvaluator(ApplicationEventPublisher publisher) {
        this.publisher = publisher;
    }

    @Override
    public boolean hasPermission(Authentication authentication, Object targetDomainObject, Object permission) {
        return granted(authentication, permission);
    }

    @Override
    public boolean hasPermission(Authentication authentication, Serializable targetId,
                                 String targetType, Object permission) {
        return granted(authentication, permission);
    }

    private boolean granted(Authentication authentication, Object permission) {
        String code = String.valueOf(permission);
        boolean allowed = authentication != null && authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(code::equals);
        if (!allowed) {
            publisher.publishEvent(AuditEvent.denied(
                    TenantContext.get().map(TenantContext.Tenant::workspaceId).orElse(null),
                    "PERM_DENIED", code, null, MDC.get(TraceIdFilter.TRACE_ID),
                    ErrorCode.PERM_DENIED.code()));
        }
        return allowed;
    }
}
