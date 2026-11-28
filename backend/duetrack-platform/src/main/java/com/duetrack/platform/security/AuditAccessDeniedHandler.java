package com.duetrack.platform.security;

import com.duetrack.common.audit.AuditEvent;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.common.tenant.TenantContext;
import com.duetrack.platform.web.TraceIdFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.csrf.InvalidCsrfTokenException;
import org.springframework.security.web.csrf.MissingCsrfTokenException;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Captures authorization rejections that occur in the security filter chain and therefore
 * cannot be intercepted by the AOP audit aspect.
 */
@Component
public class AuditAccessDeniedHandler implements AccessDeniedHandler {

    private final ApplicationEventPublisher publisher;
    private final ObjectMapper objectMapper;

    public AuditAccessDeniedHandler(ApplicationEventPublisher publisher, ObjectMapper objectMapper) {
        this.publisher = publisher;
        this.objectMapper = objectMapper;
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException exception) throws IOException, ServletException {
        boolean csrf = exception instanceof InvalidCsrfTokenException
                || exception instanceof MissingCsrfTokenException;
        ErrorCode code = csrf ? ErrorCode.AUTH_CSRF_FAILED : ErrorCode.PERM_DENIED;
        publisher.publishEvent(AuditEvent.denied(
                TenantContext.get().map(TenantContext.Tenant::workspaceId).orElse(null),
                code.code(),
                request.getRequestURI(),
                request.getRemoteAddr(),
                MDC.get(TraceIdFilter.TRACE_ID),
                code.code()));
        String traceId = MDC.get(TraceIdFilter.TRACE_ID);
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(objectMapper.writeValueAsString(
                ApiResponse.failure(code.code(), code.code(), null, traceId)));
    }
}
