package com.duetrack.web.controller;

import com.duetrack.auth.api.MeResponse;
import com.duetrack.auth.application.MeService;
import com.duetrack.auth.infrastructure.AppUserMapper;
import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.Rows;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Workspace switcher.
 *
 * <p>A user may hold one membership per workspace. The chosen workspace is kept in the HTTP
 * session and resolved by {@link Actor} on every request; only an active membership can be
 * selected, so the attribute can never be used to escalate access.
 */
@RestController
@RequestMapping("/api/v1/workspaces")
public class WorkspaceSwitchController {

    private final AppUserMapper users;
    private final MeService meService;

    public WorkspaceSwitchController(AppUserMapper users, MeService meService) {
        this.users = users;
        this.meService = meService;
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> mine() {
        MeResponse me = meService.current(authentication());
        return ApiResponse.ok(Rows.list(users.memberships(me.userId())));
    }

    @PostMapping("/{id}/switch")
    public ApiResponse<MeResponse> switchTo(@PathVariable Long id, HttpServletRequest request) {
        MeResponse me = meService.current(authentication());
        if (users.activeMembership(me.userId(), id) == 0) {
            throw new BusinessException(ErrorCode.PERM_DENIED, Map.of("workspaceId", id), null);
        }
        HttpSession session = request.getSession(true);
        session.setAttribute(Actor.WORKSPACE_ATTRIBUTE, id);
        return ApiResponse.ok(meService.current(authentication(), id));
    }

    private Authentication authentication() {
        return SecurityContextHolder.getContext().getAuthentication();
    }
}
