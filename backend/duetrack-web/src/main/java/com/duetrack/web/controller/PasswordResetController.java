package com.duetrack.web.controller;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.CoreMapper;
import com.duetrack.web.business.PasswordResetService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Password recovery without a mail dependency.
 *
 * <p>An administrator issues a one-time link and hands it over out of band; the public reset
 * endpoint redeems it. Token handling lives in {@link PasswordResetService} and is shared with the
 * member invitation flow.
 */
@RestController
@RequestMapping("/api/v1")
public class PasswordResetController {

    private final PasswordResetService service;
    private final CoreMapper core;
    private final Actor actor;

    public PasswordResetController(PasswordResetService service, CoreMapper core, Actor actor) {
        this.service = service;
        this.core = core;
        this.actor = actor;
    }

    /** Issues a one-time reset token; the raw value is returned only here. */
    @PostMapping("/users/{id}/reset-link")
    @PreAuthorize("hasAuthority('user:update')")
    public ApiResponse<Map<String, Object>> createLink(@PathVariable Long id) {
        Actor.Info current = actor.get();
        Map<String, Object> target = core.userById(id);
        if (target == null || target.get("deleted_at") != null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "id"), null);
        }
        return ApiResponse.ok(service.issue(id, current, "USER_RESET_LINK_CREATED"));
    }

    /** Public endpoint used by the /password/reset page. */
    @PostMapping("/auth/password/reset")
    public ApiResponse<Void> reset(@RequestBody Map<String, Object> body) {
        service.reset(body.get("token") == null ? "" : String.valueOf(body.get("token")),
                body.get("password") == null ? "" : String.valueOf(body.get("password")));
        return ApiResponse.ok(null);
    }
}
