package com.duetrack.web.controller;

import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.BusinessService;
import com.duetrack.web.business.CoreMapper;
import com.duetrack.web.business.Rows;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Dashboard, my-work views and the localized dictionary catalogue. */
@RestController
@RequestMapping("/api/v1")
public class DashboardController {

    private final Actor actor;
    private final BusinessService service;
    private final CoreMapper core;

    public DashboardController(Actor actor, BusinessService service, CoreMapper core) {
        this.actor = actor;
        this.service = service;
        this.core = core;
    }

    @GetMapping("/dashboard")
    public ApiResponse<Map<String, Object>> dashboard() {
        return ApiResponse.ok(service.dashboard(actor.get()));
    }

    @GetMapping("/my-work")
    public ApiResponse<Map<String, Object>> myWork(@RequestParam Map<String, String> query) {
        Map<String, Object> params = new LinkedHashMap<>(query);
        return ApiResponse.ok(service.workItems(params, actor.get()));
    }

    @GetMapping("/reports/departments")
    @PreAuthorize("hasAuthority('report:read')")
    public ApiResponse<List<Map<String, Object>>> departmentReport() {
        Map<String, Object> p = service.params(actor.get(), null);
        return ApiResponse.ok(Rows.list(core.departmentDistribution(p)));
    }

    @GetMapping("/dictionaries")
    public ApiResponse<Map<String, Object>> dictionaries() {
        Actor.Info a = actor.get();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("categories", Rows.list(core.categories(a.workspaceId())));
        result.put("tags", Rows.list(core.tags(a.workspaceId())));
        result.put("templates", Rows.list(core.itemTemplates(a.workspaceId())));
        result.put("roles", Rows.list(core.roles(a.workspaceId())));
        result.put("departments", Rows.list(core.departments(service.params(a, null))));
        result.put("users", Rows.list(core.users(service.params(a, null))));
        result.put("locations", Rows.list(core.locations(service.params(a, Map.of("status", "ACTIVE")))));
        result.put("contacts", Rows.list(core.contacts(service.params(a, Map.of("status", "ACTIVE")))));
        result.put("permissions", Rows.list(core.permissions()));
        result.put("statuses", List.of("DRAFT", "NOT_STARTED", "IN_PROGRESS", "PENDING_REVIEW",
                "COMPLETED", "CANCELLED", "ARCHIVED"));
        result.put("risks", List.of("OVERDUE", "DUE_SOON", "UNASSIGNED", "NONE"));
        result.put("notificationTypes", List.of("OVERDUE", "DUE_SOON", "PENDING_REVIEW",
                "NEW_ASSIGNMENT", "HANDOVER", "REJECTED", "REMINDER_FAILED"));
        result.put("locales", List.of("en", "zh-CN"));
        result.put("weekStarts", List.of("MONDAY", "SUNDAY"));
        result.put("dateFormats", List.of("YYYY-MM-DD", "MM/DD/YYYY", "DD/MM/YYYY"));
        return ApiResponse.ok(result);
    }
}
