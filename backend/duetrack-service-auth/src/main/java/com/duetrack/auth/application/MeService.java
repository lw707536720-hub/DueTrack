package com.duetrack.auth.application;

import com.duetrack.auth.api.MeResponse;
import com.duetrack.auth.api.UserAccount;
import com.duetrack.auth.infrastructure.AppUserMapper;
import com.duetrack.auth.infrastructure.WorkspaceInfo;
import com.duetrack.auth.infrastructure.WorkspaceMapper;
import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import java.util.List;

/** Builds the session snapshot from the authenticated principal. */
@Service
public class MeService {

    private final AppUserMapper userMapper;
    private final WorkspaceMapper workspaceMapper;

    public MeService(AppUserMapper userMapper, WorkspaceMapper workspaceMapper) {
        this.userMapper = userMapper;
        this.workspaceMapper = workspaceMapper;
    }

    public MeResponse current(Authentication authentication) {
        return current(authentication, null);
    }

    /**
     * Resolves the snapshot inside the workspace selected for this session.
     *
     * <p>An unknown or revoked workspace silently falls back to the default membership so a stale
     * session attribute can never widen access.
     */
    public MeResponse current(Authentication authentication, Long workspaceId) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new BusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS);
        }
        UserAccount account = workspaceId == null
                ? userMapper.findByEmail(authentication.getName())
                : userMapper.findByEmailAndWorkspace(authentication.getName(), workspaceId);
        if (account == null && workspaceId != null) {
            account = userMapper.findByEmail(authentication.getName());
        }
        if (account == null) {
            throw new BusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS);
        }
        WorkspaceInfo workspace = workspaceMapper.findById(account.getWorkspaceId());
        List<String> permissions = userMapper.findPermissionCodes(account.getRoleId());
        return new MeResponse(
                account.getId(),
                account.getEmail(),
                account.getDisplayName(),
                account.getLocale(),
                account.getTimezone(),
                workspace == null ? null : workspace.getId(),
                workspace == null ? null : workspace.getName(),
                workspace == null ? null : workspace.getTimezone(),
                account.getRoleKey(),
                account.getDataScope(),
                permissions);
    }

    public void touchLogin(String email) {
        userMapper.touchLogin(email);
    }
}
