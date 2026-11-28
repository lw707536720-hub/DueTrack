package com.duetrack.platform.aspect;

import com.duetrack.common.audit.AuditEvent;
import com.duetrack.common.audit.Audited;
import com.duetrack.common.tenant.TenantContext;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.MDC;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Spring AOP based user action collection.
 *
 * <p>The aspect only publishes language-neutral events; the activity service persists them
 * after the surrounding transaction commits. Actions outside a transaction (failed login,
 * permission denial) are emitted by the security listeners with an independent transaction.
 */
@Aspect
@Component
public class AuditLogAspect {

    private final ApplicationEventPublisher publisher;

    public AuditLogAspect(ApplicationEventPublisher publisher) {
        this.publisher = publisher;
    }

    /** Captures success and failure outcomes of every {@code @Audited} use case. */
    @Around("@annotation(audited)")
    public Object collect(ProceedingJoinPoint joinPoint, Audited audited) throws Throwable {
        TenantContext.Tenant tenant = TenantContext.get().orElse(null);
        String traceId = MDC.get(com.duetrack.platform.web.TraceIdFilter.TRACE_ID);
        try {
            Object result = joinPoint.proceed();
            publisher.publishEvent(event(tenant, audited, traceId, true, null));
            return result;
        } catch (Throwable failure) {
            publisher.publishEvent(event(tenant, audited, traceId, false, failure.getClass().getSimpleName()));
            throw failure;
        }
    }

    private AuditEvent event(TenantContext.Tenant tenant, Audited audited, String traceId,
                             boolean success, String errorCode) {
        return new AuditEvent(
                tenant == null ? null : tenant.userId(),
                "unknown",
                tenant == null ? null : tenant.workspaceId(),
                audited.action(),
                audited.targetType(),
                null,
                null,
                null,
                null,
                null,
                traceId,
                Instant.now(),
                success,
                errorCode);
    }
}
