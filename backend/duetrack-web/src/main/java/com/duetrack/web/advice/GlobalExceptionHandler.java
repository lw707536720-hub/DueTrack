package com.duetrack.web.advice;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.platform.web.TraceIdFilter;
import org.slf4j.MDC;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Maps exceptions to stable error codes plus an optional localized fallback message. */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private final MessageSource messageSource;

    public GlobalExceptionHandler(MessageSource messageSource) {
        this.messageSource = messageSource;
    }

    /** Domain errors keep the HTTP status meaningful but never expose stack traces. */
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusiness(BusinessException exception) {
        ErrorCode code = exception.getErrorCode();
        String message = messageSource.getMessage(code.name(), null, code.code(),
                LocaleContextHolder.getLocale());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
                ApiResponse.failure(code.code(), message, exception.getParams(),
                        MDC.get(TraceIdFilter.TRACE_ID)));
    }

    /** Authentication failures return 401 with the stable credential error code. */
    @ExceptionHandler(org.springframework.security.core.AuthenticationException.class)
    public ResponseEntity<ApiResponse<Void>> handleAuthentication(
            org.springframework.security.core.AuthenticationException exception) {
        ErrorCode code = ErrorCode.AUTH_INVALID_CREDENTIALS;
        String message = messageSource.getMessage(code.name(), null, code.code(),
                LocaleContextHolder.getLocale());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                ApiResponse.failure(code.code(), message, null, MDC.get(TraceIdFilter.TRACE_ID)));
    }

    /** Method-level @PreAuthorize rejections use the same stable code as filter-level ones. */
    @ExceptionHandler(org.springframework.security.access.AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccessDenied(
            org.springframework.security.access.AccessDeniedException exception) {
        ErrorCode code = ErrorCode.PERM_DENIED;
        String message = messageSource.getMessage(code.name(), null, code.code(),
                LocaleContextHolder.getLocale());
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(
                ApiResponse.failure(code.code(), message, null, MDC.get(TraceIdFilter.TRACE_ID)));
    }

    /** Unexpected failures are logged server side with their trace; the client receives a generic code. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception exception) {
        org.slf4j.LoggerFactory.getLogger(GlobalExceptionHandler.class)
                .error("Unhandled error trace={}", MDC.get(TraceIdFilter.TRACE_ID), exception);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                ApiResponse.failure(ErrorCode.SYSTEM_INTERNAL_ERROR.code(),
                        "Unexpected error", null, MDC.get(TraceIdFilter.TRACE_ID)));
    }
}
