package com.duetrack.common.error;

import java.util.Map;

/** Domain exception mapped to an error code by the global exception handler in the web module. */
public class BusinessException extends RuntimeException {

    private final ErrorCode errorCode;
    private final Map<String, Object> params;

    public BusinessException(ErrorCode errorCode) {
        this(errorCode, Map.of(), null);
    }

    public BusinessException(ErrorCode errorCode, Map<String, Object> params, Throwable cause) {
        super(errorCode.code(), cause);
        this.errorCode = errorCode;
        this.params = params == null ? Map.of() : Map.copyOf(params);
    }

    public ErrorCode getErrorCode() {
        return errorCode;
    }

    public Map<String, Object> getParams() {
        return params;
    }
}
