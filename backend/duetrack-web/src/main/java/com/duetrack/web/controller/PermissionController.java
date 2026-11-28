package com.duetrack.web.controller;

import com.duetrack.auth.api.MeResponse;
import com.duetrack.auth.application.MeService;
import com.duetrack.common.permission.PermissionCode;
import com.duetrack.common.response.ApiResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Button and API permission contract backed by the configurable role_permission table. */
@RestController
@RequestMapping("/api/v1")
public class PermissionController {

    public record PermissionSnapshot(List<String> codes, String dataScope, boolean exportAllowed) {
    }

    private final MeService meService;

    public PermissionController(MeService meService) {
        this.meService = meService;
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('role:read')")
    public ApiResponse<List<String>> catalogue() {
        return ApiResponse.ok(PermissionCode.catalogue());
    }

    @GetMapping("/me/permissions")
    public ApiResponse<PermissionSnapshot> myPermissions() {
        MeResponse me = meService.current(SecurityContextHolder.getContext().getAuthentication());
        boolean exportAllowed = me.permissions().contains("export:export");
        return ApiResponse.ok(new PermissionSnapshot(me.permissions(), me.dataScope(), exportAllowed));
    }
}
