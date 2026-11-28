package com.duetrack.web.controller;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.response.ApiResponse;
import com.duetrack.web.business.Actor;
import com.duetrack.web.business.BusinessService;
import com.duetrack.web.business.CoreMapper;
import com.duetrack.web.business.MiscMapper;
import com.duetrack.web.business.Rows;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Item CRUD, processing closure, attachments and CSV exchange. */
@RestController
@RequestMapping("/api/v1")
public class ItemController {

    private final Actor actor;
    private final BusinessService service;
    private final CoreMapper core;
    private final MiscMapper misc;

    @Value("${app.storage.path:./data/attachments}")
    private String storagePath;

    @Value("${app.storage.allowed-mime-types:application/pdf,image/png,image/jpeg,image/gif,image/webp,text/plain,text/csv}")
    private String allowedMimeTypes;

    /** Types that may be served with an inline disposition because they cannot run script here. */
    private static final Set<String> SAFE_INLINE = Set.of(
            "application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp",
            "text/plain", "text/csv");

    public ItemController(Actor actor, BusinessService service, CoreMapper core, MiscMapper misc) {
        this.actor = actor;
        this.service = service;
        this.core = core;
        this.misc = misc;
    }

    @GetMapping("/items")
    @PreAuthorize("hasAuthority('item:read')")
    public ApiResponse<Map<String, Object>> items(@RequestParam Map<String, String> query) {
        Map<String, Object> params = new LinkedHashMap<>(query);
        if (!query.containsKey("status") && !query.containsKey("includeArchived")) {
            params.put("excludeArchived", true);
        }
        return ApiResponse.ok(service.listItems(params, actor.get()));
    }

    @GetMapping("/items/{id}")
    @PreAuthorize("hasAuthority('item:read')")
    public ApiResponse<Map<String, Object>> item(@PathVariable Long id) {
        return ApiResponse.ok(service.itemDetail(id, actor.get()));
    }

    @PostMapping("/items")
    @PreAuthorize("hasAuthority('item:create')")
    public ApiResponse<Map<String, Object>> create(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.createItem(body, actor.get()));
    }

    @PutMapping("/items/{id}")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Map<String, Object>> update(@PathVariable Long id,
                                                   @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.updateItem(id, body, actor.get()));
    }

    @DeleteMapping("/items/{id}")
    @PreAuthorize("hasAuthority('item:delete')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.deleteItem(id, actor.get());
        return ApiResponse.ok(null);
    }

    @GetMapping("/items/trash")
    @PreAuthorize("hasAuthority('item:read')")
    public ApiResponse<List<Map<String, Object>>> trash(@RequestParam Map<String, String> query) {
        return ApiResponse.ok(service.trash(new HashMap<>(query), actor.get()));
    }

    @PostMapping("/items/{id}/recover")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Void> recover(@PathVariable Long id) {
        service.recoverItem(id, actor.get());
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/items/{id}/purge")
    @PreAuthorize("hasAuthority('item:delete')")
    public ApiResponse<Void> purge(@PathVariable Long id) {
        service.purgeItem(id, actor.get());
        return ApiResponse.ok(null);
    }

    @PostMapping("/items/{id}/transition")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Map<String, Object>> transition(@PathVariable Long id,
                                                       @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.transition(id, body, actor.get()));
    }

    @PostMapping("/items/{id}/activities")
    @PreAuthorize("hasAuthority('item:update')")
    public ApiResponse<Map<String, Object>> activity(@PathVariable Long id,
                                                     @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.addActivity(id, body, actor.get()));
    }

    @GetMapping("/items/{id}/attachments")
    @PreAuthorize("hasAuthority('attachment:read')")
    public ApiResponse<List<Map<String, Object>>> attachments(@PathVariable Long id) {
        Actor.Info a = actor.get();
        return ApiResponse.ok(Rows.list(misc.attachments(id, a.workspaceId())));
    }

    @PostMapping("/items/{id}/attachments")
    @PreAuthorize("hasAuthority('attachment:create')")
    public ApiResponse<Map<String, Object>> upload(@PathVariable Long id,
                                                   @RequestParam("file") MultipartFile file) throws IOException {
        Actor.Info a = actor.get();
        Map<String, Object> item = core.findItem(Map.of("id", id, "ws", a.workspaceId()));
        if (item == null || item.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "id"), null);
        }
        String mime = file.getContentType() == null ? "application/octet-stream" : file.getContentType();
        if (!Set.of(allowedMimeTypes.split(",")).contains(mime)) {
            throw new BusinessException(ErrorCode.STORAGE_MIME_NOT_ALLOWED, Map.of("mime", mime), null);
        }
        byte[] bytes = file.getBytes();
        String storageKey = UUID.randomUUID().toString().replace("-", "");
        Path directory = Paths.get(storagePath);
        Files.createDirectories(directory);
        Files.write(directory.resolve(storageKey), bytes);
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("itemId", id);
        row.put("fileName", file.getOriginalFilename() == null ? storageKey : file.getOriginalFilename());
        row.put("mime", mime);
        row.put("sizeBytes", bytes.length);
        row.put("storageKey", storageKey);
        row.put("sha256", sha256(bytes));
        row.put("category", "EVIDENCE");
        row.put("actorId", a.userId());
        misc.insertAttachment(row);
        service.activity(a, id, "ATTACHMENT_UPLOADED", null, row.get("fileName"), null);
        Map<String, Object> saved = misc.attachmentByKey(storageKey, a.workspaceId());
        Long savedId = saved == null ? null : Rows.num(saved.get("id"));
        return ApiResponse.ok(Map.of("id", savedId == null ? 0 : savedId));
    }

    @GetMapping("/attachments/{id}/download")
    @PreAuthorize("hasAuthority('attachment:read')")
    public ResponseEntity<byte[]> download(@PathVariable Long id) throws IOException {
        return attachmentResponse(id, false);
    }

    /** Same bytes as the download endpoint but with an inline disposition so the browser renders it. */
    @GetMapping("/attachments/{id}/preview")
    @PreAuthorize("hasAuthority('attachment:read')")
    public ResponseEntity<byte[]> preview(@PathVariable Long id) throws IOException {
        return attachmentResponse(id, true);
    }

    private ResponseEntity<byte[]> attachmentResponse(Long id, boolean inline) throws IOException {
        Actor.Info a = actor.get();
        Map<String, Object> attachment = misc.attachment(id, a.workspaceId());
        if (attachment == null || attachment.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Path file = Paths.get(storagePath).resolve(String.valueOf(attachment.get("storage_key")));
        if (!Files.exists(file)) {
            return ResponseEntity.notFound().build();
        }
        String mime = String.valueOf(attachment.get("mime"));
        // The stored MIME comes from the client declaration, so an inline response is only
        // allowed for types that a browser cannot execute in this origin.
        boolean safeInline = inline && SAFE_INLINE.contains(mime.toLowerCase(Locale.ROOT));
        String disposition = safeInline ? "inline"
                : "attachment; filename=\"" + attachment.get("file_name") + "\"";
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=60")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(mime));
        if (safeInline && mime.toLowerCase(Locale.ROOT).startsWith("text/")) {
            builder.header("Content-Security-Policy", "default-src 'none'; sandbox");
        }
        return builder.body(Files.readAllBytes(file));
    }

    @DeleteMapping("/attachments/{id}")
    @PreAuthorize("hasAuthority('attachment:delete')")
    public ApiResponse<Void> deleteAttachment(@PathVariable Long id) throws IOException {
        Actor.Info a = actor.get();
        Map<String, Object> attachment = misc.attachment(id, a.workspaceId());
        if (attachment != null) {
            Files.deleteIfExists(Paths.get(storagePath).resolve(String.valueOf(attachment.get("storage_key"))));
            misc.deleteAttachment(id, a.workspaceId());
        }
        return ApiResponse.ok(null);
    }

    @GetMapping("/items/export")
    @PreAuthorize("hasAuthority('export:export')")
    public ApiResponse<String> export(@RequestParam(defaultValue = "WORKSPACE") String scope,
                                      @RequestParam(required = false) Long scopeId,
                                      @RequestParam(defaultValue = "false") boolean includeArchived) {
        return ApiResponse.ok(service.csvExport(scope, scopeId, includeArchived, actor.get()));
    }

    @PostMapping("/items/import")
    @PreAuthorize("hasAuthority('import:create')")
    public ApiResponse<Map<String, Object>> importCsv(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "content", required = false) String content) throws IOException {
        String csv = file != null ? new String(file.getBytes(), StandardCharsets.UTF_8) : content;
        if (csv == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "file"), null);
        }
        return ApiResponse.ok(service.csvImport(csv,
                file == null ? "paste.csv" : file.getOriginalFilename(), actor.get()));
    }

    private String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (Exception ignored) {
            return "";
        }
    }
}
