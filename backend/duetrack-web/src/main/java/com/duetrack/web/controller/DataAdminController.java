package com.duetrack.web.controller;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.AuditWriter;
import com.duetrack.web.business.BusinessService;
import com.duetrack.web.business.CoreMapper;
import com.duetrack.web.business.Rows;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Reference data and P1 completion endpoints: locations, external contacts, category and tag
 * maintenance, the calendar view, the attachment register, department reporting and extension
 * requests. Everything is workspace scoped by the session, never by request input.
 */
@RestController
@RequestMapping("/api/v1")
public class DataAdminController {

    private final Actor actor;
    private final CoreMapper core;
    private final BusinessService service;
    private final AuditWriter audit;

    public DataAdminController(Actor actor, CoreMapper core, BusinessService service, AuditWriter audit) {
        this.actor = actor;
        this.core = core;
        this.service = service;
        this.audit = audit;
    }

    // ---------------------------------------------------------------- locations

    @GetMapping("/locations")
    @PreAuthorize("hasAuthority('location:read')")
    public ApiResponse<List<Map<String, Object>>> locations(@RequestParam Map<String, String> query) {
        Actor.Info a = actor.get();
        return ApiResponse.ok(Rows.list(core.locations(service.params(a, new HashMap<>(query)))));
    }

    @PostMapping("/locations")
    @PreAuthorize("hasAuthority('location:create')")
    public ApiResponse<Map<String, Object>> createLocation(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        String name = text(body.get("name"));
        if (name == null) {
            throw bad("name");
        }
        Map<String, Object> row = locationRow(body, a);
        core.insertLocation(row);
        audit.record(a, "LOCATION_CREATED", "LOCATION", name, null, row);
        return ApiResponse.ok(Map.of("name", name));
    }

    @PutMapping("/locations/{id}")
    @PreAuthorize("hasAuthority('location:update')")
    public ApiResponse<Void> updateLocation(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = locationRow(body, a);
        row.put("id", id);
        row.put("ws", a.workspaceId());
        if (body.containsKey("status")) {
            row.put("status", body.get("status"));
        }
        core.updateLocation(row);
        audit.record(a, "LOCATION_UPDATED", "LOCATION", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/locations/{id}")
    @PreAuthorize("hasAuthority('location:delete')")
    public ApiResponse<Void> deleteLocation(@PathVariable Long id) {
        Actor.Info a = actor.get();
        Map<String, Object> current = core.location(id, a.workspaceId());
        if (current == null || current.isEmpty()) {
            throw bad("id");
        }
        if (core.locationItemCount(id, a.workspaceId()) > 0) {
            Map<String, Object> row = new HashMap<>();
            row.put("id", id);
            row.put("ws", a.workspaceId());
            row.put("status", "ARCHIVED");
            core.updateLocation(row);
            audit.record(a, "LOCATION_ARCHIVED", "LOCATION", String.valueOf(id), current, row);
        } else {
            core.deleteLocation(id, a.workspaceId());
            audit.record(a, "LOCATION_DELETED", "LOCATION", String.valueOf(id), current, null);
        }
        return ApiResponse.ok(null);
    }

    private Map<String, Object> locationRow(Map<String, Object> body, Actor.Info a) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("name", text(body.get("name")));
        row.put("country", text(body.get("country")));
        row.put("state", text(body.get("state")));
        row.put("address", text(body.get("address")));
        return row;
    }

    // ---------------------------------------------------------------- external contacts

    @GetMapping("/contacts")
    @PreAuthorize("hasAuthority('contact:read')")
    public ApiResponse<List<Map<String, Object>>> contacts(@RequestParam Map<String, String> query) {
        Actor.Info a = actor.get();
        return ApiResponse.ok(Rows.list(core.contacts(service.params(a, new HashMap<>(query)))));
    }

    @PostMapping("/contacts")
    @PreAuthorize("hasAuthority('contact:create')")
    public ApiResponse<Map<String, Object>> createContact(@RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        String name = text(body.get("name"));
        if (name == null) {
            throw bad("name");
        }
        Map<String, Object> row = contactRow(body, a);
        core.insertContact(row);
        audit.record(a, "CONTACT_CREATED", "CONTACT", name, null, row);
        return ApiResponse.ok(Map.of("name", name));
    }

    @PutMapping("/contacts/{id}")
    @PreAuthorize("hasAuthority('contact:update')")
    public ApiResponse<Void> updateContact(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        Map<String, Object> row = contactRow(body, a);
        row.put("id", id);
        row.put("ws", a.workspaceId());
        if (body.containsKey("status")) {
            row.put("status", body.get("status"));
        }
        core.updateContact(row);
        audit.record(a, "CONTACT_UPDATED", "CONTACT", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/contacts/{id}")
    @PreAuthorize("hasAuthority('contact:delete')")
    public ApiResponse<Void> deleteContact(@PathVariable Long id) {
        Actor.Info a = actor.get();
        Map<String, Object> current = core.contact(id, a.workspaceId());
        if (current == null || current.isEmpty()) {
            throw bad("id");
        }
        if (core.contactItemCount(id, a.workspaceId()) > 0) {
            Map<String, Object> row = new HashMap<>();
            row.put("id", id);
            row.put("ws", a.workspaceId());
            row.put("status", "ARCHIVED");
            core.updateContact(row);
            audit.record(a, "CONTACT_ARCHIVED", "CONTACT", String.valueOf(id), current, row);
        } else {
            core.deleteContact(id, a.workspaceId());
            audit.record(a, "CONTACT_DELETED", "CONTACT", String.valueOf(id), current, null);
        }
        return ApiResponse.ok(null);
    }

    private Map<String, Object> contactRow(Map<String, Object> body, Actor.Info a) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("name", text(body.get("name")));
        row.put("email", text(body.get("email")));
        row.put("phone", text(body.get("phone")));
        row.put("organization", text(body.get("organization")));
        return row;
    }

    // ---------------------------------------------------------------- categories and tags

    @PutMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Void> updateCategory(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        String name = text(body.get("name"));
        if (name == null) {
            throw bad("name");
        }
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        row.put("name", name);
        row.put("color", body.getOrDefault("color", "#64748b"));
        row.put("sort", body.getOrDefault("sort", 50));
        core.updateCategory(row);
        audit.record(a, "CATEGORY_UPDATED", "CATEGORY", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Void> deleteCategory(@PathVariable Long id) {
        Actor.Info a = actor.get();
        if (core.categoryItemCount(id, a.workspaceId()) > 0) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "categoryId"), null);
        }
        core.deleteCategory(id, a.workspaceId());
        audit.record(a, "CATEGORY_DELETED", "CATEGORY", String.valueOf(id), null, null);
        return ApiResponse.ok(null);
    }

    @PutMapping("/tags/{id}")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Void> updateTag(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Actor.Info a = actor.get();
        String name = text(body.get("name"));
        if (name == null) {
            throw bad("name");
        }
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        row.put("name", name);
        core.updateTag(row);
        audit.record(a, "TAG_UPDATED", "TAG", String.valueOf(id), null, row);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/tags/{id}")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Void> deleteTag(@PathVariable Long id) {
        Actor.Info a = actor.get();
        core.clearTagLinks(id);
        core.deleteTag(id, a.workspaceId());
        audit.record(a, "TAG_DELETED", "TAG", String.valueOf(id), null, null);
        return ApiResponse.ok(null);
    }

    // ---------------------------------------------------------------- calendar, attachments and reports

    @GetMapping("/calendar")
    @PreAuthorize("hasAuthority('item:read')")
    public ApiResponse<Map<String, Object>> calendar(@RequestParam Map<String, String> query) {
        return ApiResponse.ok(service.calendar(new HashMap<>(query), actor.get()));
    }

    @GetMapping("/attachments")
    @PreAuthorize("hasAuthority('attachment:read')")
    public ApiResponse<Map<String, Object>> attachments(@RequestParam Map<String, String> query) {
        return ApiResponse.ok(service.attachments(new HashMap<>(query), actor.get()));
    }

    @GetMapping("/reports/overview")
    @PreAuthorize("hasAuthority('report:read')")
    public ApiResponse<Map<String, Object>> report(@RequestParam(defaultValue = "MONTH") String period) {
        return ApiResponse.ok(service.departmentReport(period, actor.get()));
    }

    // ---------------------------------------------------------------- extension requests

    @GetMapping("/extensions")
    @PreAuthorize("hasAuthority('extension:read')")
    public ApiResponse<List<Map<String, Object>>> extensions(@RequestParam Map<String, String> query) {
        return ApiResponse.ok(service.extensions(new HashMap<>(query), actor.get()));
    }

    @PostMapping("/extensions")
    @PreAuthorize("hasAuthority('extension:create')")
    public ApiResponse<Map<String, Object>> request(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.requestExtension(body, actor.get()));
    }

    @PostMapping("/extensions/{id}/decide")
    @PreAuthorize("hasAuthority('extension:approve')")
    public ApiResponse<Map<String, Object>> decide(@PathVariable Long id,
                                                   @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.decideExtension(id, body, actor.get()));
    }

    private static String text(Object value) {
        if (value == null) {
            return null;
        }
        String result = String.valueOf(value).trim();
        return result.isEmpty() ? null : result;
    }

    private static BusinessException bad(String field) {
        return new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", field), null);
    }
}
