package com.duetrack.common.response;

import java.util.Map;

/**
 * Unified REST response envelope.
 *
 * <p>{@code code} is the machine-readable contract. {@code message} is a localized fallback
 * rendered by the backend MessageSource and must never be used for client-side branching.
 * All timestamps inside {@code data} are ISO-8601 UTC or plain business dates.
 */
public record ApiResponse<T>(
        String code,
        String message,
        Map<String, Object> params,
        T data,
        String traceId) {

    /** Builds a successful response without a localized message. */
    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>("OK", null, Map.of(), data, null);
    }

    /** Builds a failure response carrying a stable error code and interpolation parameters. */
    public static <T> ApiResponse<T> failure(String code, String message, Map<String, Object> params, String traceId) {
        return new ApiResponse<>(code, message, params == null ? Map.of() : params, null, traceId);
    }
}
