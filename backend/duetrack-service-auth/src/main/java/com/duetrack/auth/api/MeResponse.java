package com.duetrack.auth.api;

import java.util.List;

/**
 * Current session snapshot consumed by the SPA and by the scheduler when it needs an actor.
 * Permission codes are stable enum-like strings, never translated text.
 */
public record MeResponse(
        Long userId,
        String email,
        String displayName,
        String locale,
        String timezone,
        Long workspaceId,
        String workspaceName,
        String workspaceTimezone,
        String roleKey,
        String dataScope,
        List<String> permissions) {
}
