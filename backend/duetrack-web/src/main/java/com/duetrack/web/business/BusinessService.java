package com.duetrack.web.business;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import com.duetrack.common.scheduler.BusinessSchedulerTasks;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.MessageSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Core P0 use cases: items, state machine, reminders, recurrence, CSV and handovers. */
@Service
public class BusinessService implements BusinessSchedulerTasks {

    private static final DateTimeFormatter UTC = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final String DEFAULT_ORDER = """
            CASE risk WHEN 'OVERDUE' THEN 0 WHEN 'UNASSIGNED' THEN 1 WHEN 'DUE_SOON' THEN 2 ELSE 3 END,
            COALESCE(i.action_deadline, i.expiry_date) ASC, i.id DESC
            """;
    private static final Set<String> CLOSED = Set.of("COMPLETED", "CANCELLED", "ARCHIVED");
    /** In-app notification types that also produce an outbound email. */
    private static final Map<String, String> MAIL_EVENTS = Map.of(
            "NEW_ASSIGNMENT", "NEW_ASSIGNMENT",
            "PENDING_REVIEW", "PENDING_REVIEW",
            "EXTENSION_REQUESTED", "EXTENSION_REQUESTED",
            "EXTENSION_APPROVED", "EXTENSION_APPROVED",
            "EXTENSION_REJECTED", "EXTENSION_REJECTED");
    private static final Map<String, Set<String>> TRANSITIONS = Map.ofEntries(
            Map.entry("DRAFT", Set.of("NOT_STARTED", "CANCELLED")),
            Map.entry("NOT_STARTED", Set.of("IN_PROGRESS", "PENDING_REVIEW", "CANCELLED", "ARCHIVED")),
            Map.entry("IN_PROGRESS", Set.of("PENDING_REVIEW", "COMPLETED", "CANCELLED", "ARCHIVED")),
            Map.entry("PENDING_REVIEW", Set.of("COMPLETED", "IN_PROGRESS", "CANCELLED")),
            Map.entry("COMPLETED", Set.of("ARCHIVED", "IN_PROGRESS")),
            Map.entry("CANCELLED", Set.of("ARCHIVED", "NOT_STARTED")),
            Map.entry("ARCHIVED", Set.of("IN_PROGRESS")));

    private final CoreMapper core;
    private final ReminderMapper reminder;
    private final MiscMapper misc;
    private final ExtensionMapper extensions;
    private final AuditWriter audit;
    private final MailService mail;
    private final ObjectMapper json;
    private final MessageSource messages;

    public BusinessService(CoreMapper core, ReminderMapper reminder, MiscMapper misc,
                           ExtensionMapper extensions, AuditWriter audit, MailService mail,
                           ObjectMapper json, MessageSource messages) {
        this.core = core;
        this.reminder = reminder;
        this.misc = misc;
        this.extensions = extensions;
        this.audit = audit;
        this.mail = mail;
        this.json = json;
        this.messages = messages;
    }

    // ---------------------------------------------------------------- shared helpers

    /** Builds the base query map. Session values always win over request values. */
    public Map<String, Object> params(Actor.Info a, Map<String, Object> extra) {
        Map<String, Object> p = new HashMap<>();
        if (extra != null) {
            p.putAll(extra);
        }
        ZoneId zone = zone(a.workspaceId());
        LocalDate today = LocalDate.now(zone);
        p.put("ws", a.workspaceId());
        p.put("userId", a.userId());
        p.put("actorId", a.userId());
        p.put("today", today.toString());
        p.put("soon", today.plusDays(30).toString());
        p.put("monthStart", today.withDayOfMonth(1) + " 00:00:00");
        p.put("scopeSql", a.scope());
        p.put("limit", 20);
        p.put("offset", 0);
        p.put("orderBy", DEFAULT_ORDER);
        return p;
    }

    public ZoneId zone(Long workspaceId) {
        Map<String, Object> workspace = core.workspace(workspaceId);
        String value = workspace == null ? null : Rows.str(workspace.get("timezone"));
        try {
            return value == null ? ZoneOffset.UTC : ZoneId.of(value);
        } catch (RuntimeException ignored) {
            return ZoneOffset.UTC;
        }
    }

    public void activity(Actor.Info a, Long itemId, String action, Object before, Object after, String remark) {
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("itemId", itemId);
        row.put("actorId", a.userId());
        row.put("actorName", a.name());
        row.put("action", action);
        row.put("beforeJson", before == null ? null : audit.write(before));
        row.put("afterJson", after == null ? null : audit.write(after));
        row.put("remark", remark);
        misc.insertActivity(row);
    }

    public void notify(Long workspaceId, Long userId, String type, String key, Map<String, Object> payload) {
        if (userId == null) {
            return;
        }
        Map<String, Object> row = new HashMap<>();
        row.put("ws", workspaceId);
        row.put("userId", userId);
        row.put("type", type);
        row.put("i18nKey", key);
        row.put("payload", audit.write(payload));
        row.put("mandatory", 0);
        reminder.insertNotification(row);
        String mailEvent = MAIL_EVENTS.get(type);
        if (mailEvent != null) {
            mail.sendEvent(workspaceId, mailEvent, userId, Rows.num(payload.get("id")));
        }
    }

    private Map<String, Object> payload(Map<String, Object> item) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", Rows.num(item.get("id")));
        payload.put("title", Rows.str(item.get("title")));
        payload.put("itemNo", Rows.str(item.get("item_no")));
        payload.put("date", Rows.str(Rows.scalar(item.get("action_deadline"))));
        return payload;
    }

    private BusinessException bad(String field) {
        return new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", field), null);
    }

    private static String text(Object value) {
        if (value == null) {
            return null;
        }
        String result = String.valueOf(value).trim();
        return result.isEmpty() ? null : result;
    }

    public static int integer(Object value, int fallback) {
        if (value == null) {
            return fallback;
        }
        try {
            return Integer.parseInt(String.valueOf(value).trim());
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    private static LocalDate date(Object value) {
        String raw = text(value);
        if (raw == null) {
            return null;
        }
        try {
            return LocalDate.parse(raw.substring(0, Math.min(10, raw.length())));
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private static String dateString(Object value) {
        if (value == null) {
            return null;
        }
        String raw = String.valueOf(value);
        return raw.length() >= 10 ? raw.substring(0, 10) : null;
    }

    private List<Long> ids(Object value) {
        List<Long> result = new ArrayList<>();
        if (value instanceof List<?> list) {
            for (Object entry : list) {
                Long id = Rows.num(entry);
                if (id != null) {
                    result.add(id);
                }
            }
        } else if (value instanceof String raw) {
            for (String part : raw.split(",")) {
                Long id = Rows.num(part.trim());
                if (id != null) {
                    result.add(id);
                }
            }
        }
        return result;
    }

    private List<String> strings(String raw) {
        try {
            return json.readValue(raw, new TypeReference<>() {
            });
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private String utcNow() {
        return LocalDateTime.ofInstant(Instant.now(), ZoneOffset.UTC).format(UTC);
    }

    private String utcAt(LocalDate businessDate, ZoneId zone, int hour) {
        return LocalDateTime.ofInstant(businessDate.atTime(hour, 0).atZone(zone).toInstant(),
                ZoneOffset.UTC).format(UTC);
    }

    // ---------------------------------------------------------------- dashboard and lists

    public Map<String, Object> dashboard(Actor.Info a) {
        Map<String, Object> p = params(a, null);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("stats", Rows.one(core.dashboardStats(p)));
        p.put("limit", 8);
        result.put("todos", Rows.list(core.workItems(p)));
        result.put("distribution", Rows.list(core.departmentDistribution(p)));
        result.put("statuses", Rows.list(core.statusBreakdown(p)));
        p.put("unread", 1);
        p.put("limit", 6);
        result.put("notifications", Rows.list(reminder.notifications(p)));
        result.put("unread", reminder.unreadCount(a.workspaceId(), a.userId()));
        return result;
    }

    public Map<String, Object> listItems(Map<String, Object> query, Actor.Info a) {
        int page = Math.max(1, integer(query.get("page"), 1));
        int size = Math.min(200, Math.max(1, integer(query.get("size"), 20)));
        Map<String, Object> p = params(a, query);
        p.put("limit", size);
        p.put("offset", (page - 1) * size);
        p.put("orderBy", order(text(query.get("sort"))));
        long total = core.countItems(p);
        List<Map<String, Object>> rows = Rows.list(core.listItems(p));
        return Map.of("rows", rows, "total", total, "page", page, "size", size);
    }

    private String order(String sort) {
        return switch (sort == null ? "" : sort) {
            case "deadline" -> "COALESCE(i.action_deadline, i.expiry_date) ASC, i.id DESC";
            case "deadlineDesc" -> "COALESCE(i.action_deadline, i.expiry_date) DESC, i.id DESC";
            case "title" -> "i.title ASC";
            case "updated" -> "i.updated_at DESC";
            default -> DEFAULT_ORDER;
        };
    }

    public Map<String, Object> workItems(Map<String, Object> query, Actor.Info a) {
        Map<String, Object> p = params(a, null);
        String relation = text(query.get("relation"));
        if ("owner".equals(relation)) {
            p.put("ownerOnly", true);
        } else if ("reviewer".equals(relation)) {
            p.put("reviewerOnly", true);
        } else if ("watcher".equals(relation)) {
            p.put("watcherOnly", true);
        } else if ("pending".equals(relation)) {
            p.put("pending", true);
        }
        p.put("limit", Math.min(200, Math.max(1, integer(query.get("size"), 50))));
        p.put("offset", Math.max(0, integer(query.get("offset"), 0)));
        return Map.of("rows", Rows.list(core.workItems(p)));
    }

    public Map<String, Object> itemDetail(Long id, Actor.Info a) {
        Map<String, Object> p = params(a, Map.of("id", id));
        Map<String, Object> raw = core.findItem(p);
        if (raw == null || raw.isEmpty()) {
            throw bad("id");
        }
        Map<String, Object> result = Rows.one(raw);
        LocalDate today = LocalDate.now(zone(a.workspaceId()));
        result.put("risk", riskOf(raw, today));
        result.put("daysLeft", daysLeftOf(raw, today));
        Long reviewerId = Rows.num(raw.get("reviewer_user_id"));
        result.put("availableActions", availableActions(Rows.str(raw.get("status")), reviewerId, a.userId()));
        Long predecessorId = Rows.num(raw.get("predecessor_item_id"));
        if (predecessorId != null) {
            Map<String, Object> oldItem = core.findItem(params(a, Map.of("id", predecessorId)));
            result.put("predecessor", oldItem.isEmpty() ? null : briefItem(oldItem));
        } else {
            result.put("predecessor", null);
        }
        result.put("successors", Rows.list(core.successorsOf(id, a.workspaceId())));
        result.put("activities", Rows.list(misc.activities(id, a.workspaceId())));
        result.put("attachments", Rows.list(misc.attachments(id, a.workspaceId())));
        result.put("watchers", Rows.list(core.watchers(id)));
        result.put("tags", Rows.list(core.itemTags(id)));
        Map<String, Object> planParams = params(a, null);
        planParams.put("itemId", id);
        planParams.put("limit", 50);
        result.put("plans", Rows.list(reminder.plans(planParams)));
        result.put("occurrence", Rows.one(reminder.occurrenceOfItem(id)));
        result.put("extensions", Rows.list(extensions.byItem(id, a.workspaceId())));
        return result;
    }

    /** Archives the old certificate when its renewal completes. Idempotent and inside the caller's transaction. */
    private void archivePredecessor(Long renewalId, Actor.Info a) {
        Map<String, Object> renewal = core.findItem(params(a, Map.of("id", renewalId)));
        Long predecessorId = Rows.num(renewal.get("predecessor_item_id"));
        if (predecessorId == null) {
            return;
        }
        Map<String, Object> oldItem = core.findItem(params(a, Map.of("id", predecessorId)));
        if (oldItem.isEmpty() || "ARCHIVED".equals(Rows.str(oldItem.get("status")))) {
            return;
        }
        Map<String, Object> update = new HashMap<>();
        update.put("id", predecessorId);
        update.put("ws", a.workspaceId());
        update.put("status", "ARCHIVED");
        update.put("archivedAt", true);
        update.put("archivedFrom", Rows.str(oldItem.get("status")));
        core.updateItem(update);
        reminder.skipPlans(predecessorId);
        Map<String, Object> after = core.findItem(params(a, Map.of("id", predecessorId)));
        activity(a, predecessorId, "ARCHIVED_BY_RENEWAL", Rows.one(oldItem), Rows.one(after), null);
        audit.record(a, "ARCHIVED_BY_RENEWAL", "ITEM", String.valueOf(predecessorId),
                Rows.one(oldItem), Rows.one(after));
    }

    /** A predecessor must exist in this workspace, be terminal, and never point at itself. */
    private Long validatePredecessor(Object rawId, Actor.Info a) {
        Long id = Rows.num(rawId);
        if (id == null) {
            return null;
        }
        Map<String, Object> oldItem = core.findItem(params(a, Map.of("id", id)));
        String status = oldItem == null ? null : Rows.str(oldItem.get("status"));
        if (oldItem == null || oldItem.isEmpty()
                || !("COMPLETED".equals(status) || "ARCHIVED".equals(status))) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    Map.of("field", "predecessorItemId"), null);
        }
        return id;
    }

    /** Compact item summary used for renewal links. */
    private Map<String, Object> briefItem(Map<String, Object> raw) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", Rows.num(raw.get("id")));
        result.put("itemNo", Rows.str(raw.get("item_no")));
        result.put("title", Rows.str(raw.get("title")));
        result.put("status", Rows.str(raw.get("status")));
        result.put("expiryDate", Rows.scalar(raw.get("expiry_date")));
        return result;
    }

    /** Baseline date for risk and remaining days: action deadline first, then expiry. */
    private LocalDate deadlineOf(Map<String, Object> item) {
        LocalDate deadline = date(item.get("action_deadline"));
        return deadline != null ? deadline : date(item.get("expiry_date"));
    }

    /** Remaining whole days in the workspace time zone; null for closed or undated items. */
    private Integer daysLeftOf(Map<String, Object> item, LocalDate today) {
        String status = Rows.str(item.get("status"));
        if (status != null && CLOSED.contains(status)) {
            return null;
        }
        LocalDate deadline = deadlineOf(item);
        return deadline == null ? null : (int) java.time.temporal.ChronoUnit.DAYS.between(today, deadline);
    }

    /** Actions valid for the current state; the client renders labels, the server owns the state machine. */
    private List<String> availableActions(String status, Long reviewerId, Long actorId) {
        List<String> result = new ArrayList<>();
        boolean hasReviewer = reviewerId != null;
        boolean isReviewer = hasReviewer && java.util.Objects.equals(reviewerId, actorId);
        switch (status == null ? "" : status) {
            case "DRAFT" -> result.add("activate");
            case "NOT_STARTED" -> {
                result.add("start");
                if (hasReviewer) result.add("submit");
                result.add("archive");
                result.add("cancel");
            }
            case "IN_PROGRESS" -> {
                if (hasReviewer) result.add("submit");
                else result.add("complete");
                result.add("archive");
                result.add("cancel");
            }
            case "PENDING_REVIEW" -> {
                if (isReviewer) {
                    result.add("confirm");
                    result.add("reject");
                }
            }
            case "COMPLETED" -> result.add("archive");
            case "CANCELLED", "ARCHIVED" -> result.add("restore");
            default -> { }
        }
        return result;
    }

    private String riskOf(Map<String, Object> item, LocalDate today) {
        String status = Rows.str(item.get("status"));
        if (status != null && CLOSED.contains(status)) {
            return "NONE";
        }
        if (item.get("owner_user_id") == null) {
            return "UNASSIGNED";
        }
        LocalDate deadline = deadlineOf(item);
        if (deadline == null) {
            return "NONE";
        }
        if (deadline.isBefore(today)) {
            return "OVERDUE";
        }
        return deadline.isAfter(today.plusDays(30)) ? "NONE" : "DUE_SOON";
    }

    // ---------------------------------------------------------------- item lifecycle

    @Transactional
    public Map<String, Object> createItem(Map<String, Object> body, Actor.Info a) {
        String title = text(body.get("title"));
        if (title == null) {
            throw bad("title");
        }
        LocalDate expiry = date(body.get("expiryDate"));
        int notice = integer(body.get("noticePeriodDays"), 0);
        String actionDeadline = text(body.get("actionDeadline"));
        if (actionDeadline == null && expiry != null) {
            actionDeadline = expiry.minusDays(notice).toString();
        }
        String status = "DRAFT".equals(text(body.get("status"))) ? "DRAFT" : "NOT_STARTED";
        Long predecessorId = validatePredecessor(body.get("predecessorItemId"), a);
        String itemNo = core.nextItemNo(a.workspaceId());
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("predecessorItemId", predecessorId);
        row.put("itemNo", itemNo);
        row.put("title", title);
        row.put("description", body.get("description"));
        row.put("categoryId", Rows.num(body.get("categoryId")));
        row.put("departmentId", Rows.num(body.get("departmentId")) != null
                ? Rows.num(body.get("departmentId")) : a.departmentId());
        row.put("ownerUserId", Rows.num(body.get("ownerUserId")));
        row.put("backupOwnerUserId", Rows.num(body.get("backupOwnerUserId")));
        row.put("reviewerUserId", Rows.num(body.get("reviewerUserId")));
        row.put("status", status);
        row.put("validFrom", text(body.get("validFrom")));
        row.put("expiryDate", expiry == null ? null : expiry.toString());
        row.put("actionDeadline", actionDeadline);
        row.put("noticePeriodDays", notice);
        row.put("autoRenew", "true".equals(String.valueOf(body.get("autoRenew"))) ? 1 : 0);
        row.put("locationId", Rows.num(body.get("locationId")));
        row.put("externalContactId", Rows.num(body.get("externalContactId")));
        row.put("recurrenceTemplateId", Rows.num(body.get("recurrenceTemplateId")));
        row.put("actorId", a.userId());
        core.insertItem(row);
        Map<String, Object> item = core.itemByNo(itemNo, a.workspaceId());
        Long itemId = Rows.num(item.get("id"));
        for (Long watcher : ids(body.get("watchers"))) {
            core.insertWatcher(Map.of("itemId", itemId, "userId", watcher, "ws", a.workspaceId()));
        }
        for (Long tag : ids(body.get("tags"))) {
            core.insertItemTag(Map.of("itemId", itemId, "tagId", tag, "ws", a.workspaceId()));
        }
        activity(a, itemId, "ITEM_CREATED", null, Rows.one(item), null);
        audit.record(a, "ITEM_CREATED", "ITEM", String.valueOf(itemId), null, Rows.one(item));
        if (predecessorId != null) {
            Map<String, Object> oldItem = core.findItem(params(a, Map.of("id", predecessorId)));
            activity(a, predecessorId, "RENEWAL_CREATED", Rows.one(oldItem), Rows.one(item), null);
            activity(a, itemId, "RENEWED_FROM", null, Rows.one(oldItem), null);
        }
        if (!"DRAFT".equals(status)) {
            rebuildPlans(itemId, a.workspaceId());
            notifyAssignment(item, a);
        }
        return itemDetail(itemId, a);
    }

    private void notifyAssignment(Map<String, Object> item, Actor.Info a) {
        Long owner = Rows.num(item.get("owner_user_id"));
        if (owner != null && !owner.equals(a.userId())) {
            notify(a.workspaceId(), owner, "NEW_ASSIGNMENT", "notification.newAssignment", payload(item));
        }
    }

    @Transactional
    public Map<String, Object> updateItem(Long id, Map<String, Object> body, Actor.Info a) {
        Map<String, Object> p = params(a, Map.of("id", id));
        Map<String, Object> before = core.findItem(p);
        if (before == null || before.isEmpty()) {
            throw bad("id");
        }
        boolean sensitive = dateChanged(before, body, "expiry_date", "expiryDate")
                || dateChanged(before, body, "action_deadline", "actionDeadline")
                || dateChanged(before, body, "valid_from", "validFrom")
                || (body.containsKey("ownerUserId") && !java.util.Objects.equals(
                        Rows.num(body.get("ownerUserId")), Rows.num(before.get("owner_user_id"))))
                || (body.containsKey("noticePeriodDays") && integer(body.get("noticePeriodDays"), 0)
                        != integer(before.get("notice_period_days"), 0));
        String reason = text(body.get("reason"));
        if (sensitive && reason == null) {
            throw bad("reason");
        }
        LocalDate expiry = date(body.get("expiryDate"));
        String actionDeadline = text(body.get("actionDeadline"));
        if (body.containsKey("expiryDate") && actionDeadline == null && expiry != null) {
            int notice = integer(body.getOrDefault("noticePeriodDays", before.get("notice_period_days")), 0);
            actionDeadline = expiry.minusDays(notice).toString();
        }
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        put(row, body, "title");
        put(row, body, "description");
        put(row, body, "categoryId");
        put(row, body, "departmentId");
        put(row, body, "validFrom");
        put(row, body, "noticePeriodDays");
        if (expiry != null) {
            row.put("expiryDate", expiry.toString());
        }
        if (actionDeadline != null) {
            row.put("actionDeadline", actionDeadline);
        }
        if (body.containsKey("ownerUserId")) {
            row.put("hasOwner", true);
            row.put("ownerUserId", Rows.num(body.get("ownerUserId")));
        }
        if (body.containsKey("backupOwnerUserId")) {
            row.put("hasBackup", true);
            row.put("backupOwnerUserId", Rows.num(body.get("backupOwnerUserId")));
        }
        if (body.containsKey("reviewerUserId")) {
            row.put("hasReviewer", true);
            row.put("reviewerUserId", Rows.num(body.get("reviewerUserId")));
        }
        if (body.containsKey("autoRenew")) {
            row.put("autoRenew", "true".equals(String.valueOf(body.get("autoRenew"))) ? 1 : 0);
        }
        if (body.containsKey("locationId")) {
            row.put("hasLocation", true);
            row.put("locationId", Rows.num(body.get("locationId")));
        }
        if (body.containsKey("externalContactId")) {
            row.put("hasExternalContact", true);
            row.put("externalContactId", Rows.num(body.get("externalContactId")));
        }
        if (body.containsKey("watchers")) {
            core.clearWatchers(id);
            for (Long watcher : ids(body.get("watchers"))) {
                core.insertWatcher(Map.of("itemId", id, "userId", watcher, "ws", a.workspaceId()));
            }
        }
        if (body.containsKey("tags")) {
            core.clearItemTags(id);
            for (Long tag : ids(body.get("tags"))) {
                core.insertItemTag(Map.of("itemId", id, "tagId", tag, "ws", a.workspaceId()));
            }
        }
        if (row.size() > 2) {
            core.updateItem(row);
        }
        Map<String, Object> after = core.findItem(p);
        activity(a, id, "ITEM_UPDATED", Rows.one(before), Rows.one(after), reason);
        audit.record(a, "ITEM_UPDATED", "ITEM", String.valueOf(id), Rows.one(before), Rows.one(after));
        if (sensitive) {
            reminder.supersedePlans(id);
            rebuildPlans(id, a.workspaceId());
            if (body.containsKey("ownerUserId")) {
                notifyAssignment(after, a);
            }
        }
        return itemDetail(id, a);
    }

    private void put(Map<String, Object> row, Map<String, Object> body, String key) {
        if (body.containsKey(key)) {
            row.put(key, body.get(key));
        }
    }

    private boolean dateChanged(Map<String, Object> before, Map<String, Object> body,
                                String column, String key) {
        if (!body.containsKey(key)) {
            return false;
        }
        String incoming = dateString(body.get(key));
        String existing = dateString(Rows.scalar(before.get(column)));
        return !java.util.Objects.equals(incoming, existing);
    }

    @Transactional
    public Map<String, Object> transition(Long id, Map<String, Object> body, Actor.Info a) {
        Map<String, Object> p = params(a, Map.of("id", id));
        Map<String, Object> before = core.findItem(p);
        if (before == null || before.isEmpty()) {
            throw bad("id");
        }
        String from = Rows.str(before.get("status"));
        String action = text(body.get("action"));
        String to = target(action, from);
        // Without a reviewer there is nobody to confirm; a submit completes the item directly.
        boolean noReviewer = Rows.num(before.get("reviewer_user_id")) == null;
        if ("submit".equals(action) && noReviewer) {
            to = "COMPLETED";
        }
        if ("restore".equals(action)) {
            if ("CANCELLED".equals(from)) {
                to = "NOT_STARTED";
            } else if ("ARCHIVED".equals(from)) {
                String archivedFrom = text(before.get("archived_from"));
                to = archivedFrom == null || "ARCHIVED".equals(archivedFrom) ? "IN_PROGRESS" : archivedFrom;
            } else {
                throw new BusinessException(ErrorCode.ITEM_STATE_ILLEGAL_TRANSITION,
                        Map.of("from", String.valueOf(from), "to", "RESTORED"), null);
            }
        } else if (to == null || !TRANSITIONS.getOrDefault(from, Set.of()).contains(to)) {
            throw new BusinessException(ErrorCode.ITEM_STATE_ILLEGAL_TRANSITION,
                    Map.of("from", String.valueOf(from), "to", String.valueOf(to)), null);
        }
        String reason = text(body.get("reason"));
        String note = text(body.get("note"));
        if (("cancel".equals(action) || "reject".equals(action) || "archive".equals(action))
                && reason == null) {
            throw bad("reason");
        }
        // Submitting a result always needs a written note: the reviewer confirms against it.
        if ("submit".equals(action) && note == null) {
            throw bad("note");
        }
        // An item with a reviewer cannot skip the review step via the direct "complete" action.
        if ("complete".equals(action) && Rows.num(before.get("reviewer_user_id")) != null) {
            throw new BusinessException(ErrorCode.PERM_DENIED,
                    Map.of("reason", "Submit for reviewer confirmation instead"), null);
        }
        // Only the assigned reviewer may confirm or return an item.
        if (("confirm".equals(action) || "reject".equals(action))
                && !java.util.Objects.equals(Rows.num(before.get("reviewer_user_id")), a.userId())) {
            throw new BusinessException(ErrorCode.PERM_DENIED,
                    Map.of("reason", "Reviewer only"), null);
        }
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("ws", a.workspaceId());
        row.put("status", to);
        if ("cancel".equals(action)) {
            row.put("cancelReason", reason);
        }
        if ("archive".equals(action)) {
            row.put("archivedAt", true);
            row.put("archivedFrom", "COMPLETED".equals(from) || "CANCELLED".equals(from) ? from : "IN_PROGRESS");
        }
        if ("restore".equals(action)) {
            row.put("clearArchived", true);
            if ("CANCELLED".equals(from)) {
                row.put("cancelReason", "");
            }
        }
        core.updateItem(row);
        Map<String, Object> after = core.findItem(p);
        activity(a, id, "ITEM_" + to, Rows.one(before), Rows.one(after),
                "submit".equals(action) ? note : reason);
        audit.record(a, "ITEM_" + to, "ITEM", String.valueOf(id), Rows.one(before), Rows.one(after));
        if (CLOSED.contains(to)) {
            reminder.skipPlans(id);
        }
        if ("submit".equals(action)) {
            notify(a.workspaceId(), Rows.num(before.get("reviewer_user_id")), "PENDING_REVIEW",
                    "notification.pendingReview", payload(before));
        }
        if ("reject".equals(action)) {
            notify(a.workspaceId(), Rows.num(before.get("owner_user_id")), "REJECTED",
                    "notification.rejected", payload(before));
        }
        if ("COMPLETED".equals(to)) {
            completeOccurrenceForItem(id, a.workspaceId());
            archivePredecessor(id, a);
        }
        return itemDetail(id, a);
    }

    private String target(String action, String from) {
        if (action == null) {
            return null;
        }
        return switch (action) {
            case "activate" -> "NOT_STARTED";
            case "start" -> "IN_PROGRESS";
            case "submit" -> "PENDING_REVIEW";
            case "confirm", "complete" -> "COMPLETED";
            case "reject" -> "IN_PROGRESS";
            case "cancel" -> "CANCELLED";
            case "archive" -> "ARCHIVED";
            case "restore" -> "IN_PROGRESS";
            default -> null;
        };
    }

    @Transactional
    public void deleteItem(Long id, Actor.Info a) {
        Map<String, Object> p = params(a, Map.of("id", id));
        Map<String, Object> item = core.findItem(p);
        if (item == null || !"DRAFT".equals(Rows.str(item.get("status")))) {
            throw new BusinessException(ErrorCode.ITEM_STATE_ILLEGAL_TRANSITION,
                    Map.of("reason", "Only drafts can be deleted"), null);
        }
        core.trashDraft(id, a.workspaceId());
        audit.record(a, "ITEM_TRASHED", "ITEM", String.valueOf(id), Rows.one(item), null);
    }

    public List<Map<String, Object>> trash(Map<String, Object> query, Actor.Info a) {
        Map<String, Object> p = new HashMap<>();
        p.put("ws", a.workspaceId());
        p.put("limit", Math.min(200, Math.max(1, integer(query.get("size"), 50))));
        p.put("offset", Math.max(0, integer(query.get("offset"), 0)));
        return Rows.list(core.trashedItems(p));
    }

    public void recoverItem(Long id, Actor.Info a) {
        if (core.recoverDraft(id, a.workspaceId()) == 0) {
            throw bad("id");
        }
        audit.record(a, "ITEM_RECOVERED", "ITEM", String.valueOf(id), null, null);
    }

    public void purgeItem(Long id, Actor.Info a) {
        Map<String, Object> item = core.trashedItem(id, a.workspaceId());
        if (item == null || item.isEmpty()) {
            throw bad("id");
        }
        core.clearWatchers(id);
        core.clearItemTags(id);
        core.deleteDraft(id, a.workspaceId());
        audit.record(a, "ITEM_PURGED", "ITEM", String.valueOf(id), Rows.one(item), null);
    }

    @Transactional
    public Map<String, Object> addActivity(Long id, Map<String, Object> body, Actor.Info a) {
        String remark = text(body.get("remark"));
        if (remark == null) {
            throw bad("remark");
        }
        Map<String, Object> p = params(a, Map.of("id", id));
        Map<String, Object> item = core.findItem(p);
        if (item == null || item.isEmpty()) {
            throw bad("id");
        }
        activity(a, id, "PROGRESS_NOTE", null, null, remark);
        return itemDetail(id, a);
    }

    // ---------------------------------------------------------------- reminders

    /** Rebuilds PLANNED plans after a date, owner or rule change. Old plans are superseded first. */
    public void rebuildPlans(Long itemId, Long workspaceId) {
        Map<String, Object> item = core.findItem(Map.of("id", itemId, "ws", workspaceId));
        if (item == null || item.isEmpty()) {
            return;
        }
        String status = Rows.str(item.get("status"));
        if (status == null || CLOSED.contains(status) || "DRAFT".equals(status)) {
            return;
        }
        Map<String, Object> lookup = new HashMap<>();
        lookup.put("ws", workspaceId);
        lookup.put("itemId", itemId);
        lookup.put("templateId", Rows.num(item.get("recurrence_template_id")));
        lookup.put("departmentId", Rows.num(item.get("department_id")));
        Map<String, Object> rule = reminder.resolveRule(lookup);
        if (rule == null || rule.isEmpty()) {
            return;
        }
        LocalDate base = date(item.get("action_deadline"));
        if (base == null) {
            base = date(item.get("expiry_date"));
        }
        if (base == null) {
            return;
        }
        ZoneId zone = zone(workspaceId);
        Long ruleId = Rows.num(rule.get("id"));
        List<String> targets = strings(String.valueOf(Rows.scalar(rule.get("targets"))));
        String targetsJson = audit.write(targets);
        List<Integer> nodes = new ArrayList<>();
        try {
            nodes = json.readValue(String.valueOf(Rows.scalar(rule.get("reminder_nodes"))),
                    new TypeReference<>() {
                    });
        } catch (Exception ignored) {
            nodes = List.of(-7, 0);
        }
        Map<String, Object> occurrence = reminder.occurrenceOfItem(itemId);
        Long occurrenceId = occurrence == null ? null : Rows.num(occurrence.get("id"));
        for (Integer offset : nodes) {
            addPlan(workspaceId, itemId, occurrenceId, ruleId, base.plusDays(offset),
                    zone, targetsJson);
        }
        int repeat = integer(rule.get("overdue_repeat_days"), 0);
        if (repeat > 0) {
            for (int i = 1; i <= 3; i++) {
                addPlan(workspaceId, itemId, occurrenceId, ruleId,
                        base.plusDays((long) repeat * i), zone, targetsJson);
            }
        }
    }

    private void addPlan(Long workspaceId, Long itemId, Long occurrenceId, Long ruleId,
                         LocalDate businessDate, ZoneId zone, String targets) {
        String plannedAt = utcAt(businessDate, zone, 9);
        String key = itemId + "|" + occurrenceId + "|" + ruleId + "|" + plannedAt;
        Map<String, Object> row = new HashMap<>();
        row.put("ws", workspaceId);
        row.put("itemId", itemId);
        row.put("occurrenceId", occurrenceId);
        row.put("ruleId", ruleId);
        row.put("plannedAt", plannedAt);
        row.put("targets", targets);
        row.put("key", key);
        reminder.insertPlan(row);
    }

    @Override
    @Transactional
    public void scanReminders() {
        List<Map<String, Object>> due = reminder.duePlans(utcNow());
        for (Map<String, Object> plan : due) {
            Long planId = Rows.num(plan.get("id"));
            Long workspaceId = Rows.num(plan.get("workspace_id"));
            Long itemId = Rows.num(plan.get("item_id"));
            String itemStatus = Rows.str(plan.get("item_status"));
            if (itemStatus != null && CLOSED.contains(itemStatus)) {
                reminder.forcePlanStatus(planId, workspaceId, "SKIPPED");
                continue;
            }
            if (reminder.updatePlanStatus(planId, "SENT") == 0) {
                continue;
            }
            try {
                List<String> targets = strings(String.valueOf(Rows.scalar(plan.get("targets_json"))));
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("title", Rows.str(plan.get("item_title")));
                payload.put("itemNo", Rows.str(plan.get("item_no")));
                payload.put("date", dateString(plan.get("action_deadline")));
                String channel = Rows.str(plan.get("rule_channel"));
                boolean mailChannel = channel != null && channel.contains("EMAIL");
                String mailEvent = mailEventOf(plan, workspaceId);
                Map<String, Object> recipients = recipients(plan, targets);
                for (Map.Entry<String, Object> entry : recipients.entrySet()) {
                    Long userId = Rows.num(entry.getValue());
                    if (userId != null) {
                        notify(workspaceId, userId, "DUE_SOON", "notification.dueSoon", payload);
                        if (mailChannel) {
                            mail.sendEvent(workspaceId, mailEvent, userId, itemId);
                        }
                    }
                }
                Map<String, Object> log = new HashMap<>();
                log.put("ws", workspaceId);
                log.put("planId", planId);
                log.put("itemId", itemId);
                log.put("plannedAt", dateString(plan.get("planned_at")));
                log.put("result", "SENT");
                log.put("attemptNo", 1);
                log.put("locale", workspaceLocale(workspaceId));
                log.put("content", render(workspaceId, payload));
                reminder.insertLog(log);
            } catch (RuntimeException failure) {
                reminder.forcePlanStatus(planId, workspaceId, "FAILED");
                Map<String, Object> log = new HashMap<>();
                log.put("ws", workspaceId);
                log.put("planId", planId);
                log.put("itemId", itemId);
                log.put("plannedAt", dateString(plan.get("planned_at")));
                log.put("result", "FAILED");
                log.put("errorCode", "DELIVERY_FAILED");
                log.put("errorMsg", failure.getMessage());
                log.put("attemptNo", 1);
                log.put("locale", workspaceLocale(workspaceId));
                log.put("content", null);
                reminder.insertLog(log);
                notify(workspaceId, Rows.num(plan.get("owner_user_id")), "REMINDER_FAILED",
                        "notification.reminderFailed", Map.of("itemNo", String.valueOf(plan.get("item_no"))));
            }
        }
    }

    private String mailEventOf(Map<String, Object> plan, Long workspaceId) {
        LocalDate today = LocalDate.now(zone(workspaceId));
        LocalDate deadline = date(plan.get("action_deadline"));
        if (deadline == null) {
            deadline = date(plan.get("expiry_date"));
        }
        return deadline != null && deadline.isBefore(today) ? "OVERDUE" : "REMINDER";
    }

    private Map<String, Object> recipients(Map<String, Object> plan, List<String> targets) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (String target : targets) {
            switch (target) {
                case "OWNER" -> result.put("OWNER", plan.get("owner_user_id"));
                case "BACKUP" -> result.put("BACKUP", plan.get("backup_owner_user_id"));
                case "REVIEWER" -> result.put("REVIEWER", plan.get("reviewer_user_id"));
                default -> {
                }
            }
        }
        if (targets.contains("WATCHER")) {
            for (Map<String, Object> watcher : core.watchers(Rows.num(plan.get("item_id")))) {
                result.put("WATCHER_" + watcher.get("user_id"), watcher.get("user_id"));
            }
        }
        return result;
    }

    private String workspaceLocale(Long workspaceId) {
        Map<String, Object> workspace = core.workspace(workspaceId);
        return workspace == null ? "en" : String.valueOf(workspace.getOrDefault("locale", "en"));
    }

    private String render(Long workspaceId, Map<String, Object> payload) {
        Locale locale = Locale.forLanguageTag(workspaceLocale(workspaceId));
        return messages.getMessage("notification.dueSoon",
                new Object[]{payload.get("title"), payload.get("date")}, "Due soon", locale);
    }

    // ---------------------------------------------------------------- recurrence

    @Override
    @Transactional
    public void generateOccurrences() {
        for (Map<String, Object> template : reminder.activeTemplates()) {
            Long workspaceId = Rows.num(template.get("workspace_id"));
            ensurePeriods(template, workspaceId, 2);
        }
    }

    @Transactional
    public List<Map<String, Object>> generateNextPeriod(Long templateId, Actor.Info a) {
        Map<String, Object> template = reminder.recurrenceTemplate(templateId, a.workspaceId());
        if (template == null || template.isEmpty()) {
            throw bad("templateId");
        }
        ensurePeriods(template, a.workspaceId(), 2);
        audit.record(a, "RECURRENCE_GENERATED", "TEMPLATE", String.valueOf(templateId), null, null);
        Map<String, Object> p = params(a, null);
        p.put("templateId", templateId);
        p.put("limit", 50);
        return Rows.list(reminder.occurrences(p));
    }

    private void ensurePeriods(Map<String, Object> template, Long workspaceId, int count) {
        Long templateId = Rows.num(template.get("id"));
        ZoneId zone = zone(workspaceId);
        LocalDate today = LocalDate.now(zone);
        String rrule = String.valueOf(template.getOrDefault("rrule", "FREQ=MONTHLY;INTERVAL=1"));
        String frequency = rrule.contains("WEEKLY") ? "WEEKLY"
                : rrule.contains("YEARLY") ? "YEARLY"
                : rrule.contains("QUARTERLY") ? "QUARTERLY" : "MONTHLY";
        int interval = 1;
        for (String part : rrule.split(";")) {
            if (part.startsWith("INTERVAL=")) {
                interval = Math.max(1, integer(part.substring(9), 1));
            }
        }
        int dueOffset = integer(template.get("due_offset_days"), 0);
        for (int i = 0; i < count; i++) {
            LocalDate periodStart = switch (frequency) {
                case "WEEKLY" -> today.with(DayOfWeek.MONDAY).plusWeeks((long) interval * i);
                case "YEARLY" -> LocalDate.of((int) (today.getYear() + (long) interval * i), 1, 1);
                case "QUARTERLY" -> LocalDate.of(today.getYear(), ((today.getMonthValue() - 1) / 3) * 3 + 1, 1)
                        .plusMonths((long) interval * 3 * i);
                default -> today.withDayOfMonth(1).plusMonths((long) interval * i);
            };
            String periodKey = switch (frequency) {
                case "WEEKLY" -> periodStart.toString();
                case "YEARLY" -> String.valueOf(periodStart.getYear());
                case "QUARTERLY" -> periodStart.getYear() + "-Q" + ((periodStart.getMonthValue() - 1) / 3 + 1);
                default -> periodStart.getYear() + "-" + String.format("%02d", periodStart.getMonthValue());
            };
            if (reminder.occurrenceByPeriod(templateId, periodKey) != null) {
                continue;
            }
            materializeOccurrence(template, workspaceId, periodKey,
                    periodStart.plusDays(dueOffset), zone);
        }
    }

    private void materializeOccurrence(Map<String, Object> template, Long workspaceId,
                                      String periodKey, LocalDate dueDate, ZoneId zone) {
        Long templateId = Rows.num(template.get("id"));
        String itemNo = core.nextItemNo(workspaceId);
        Map<String, Object> row = new HashMap<>();
        row.put("ws", workspaceId);
        row.put("itemNo", itemNo);
        row.put("title", String.valueOf(template.get("name")) + " " + periodKey);
        row.put("description", template.get("completion_instruction"));
        row.put("categoryId", Rows.num(template.get("category_id")));
        row.put("departmentId", Rows.num(template.get("department_id")));
        row.put("ownerUserId", Rows.num(template.get("default_owner_user_id")));
        row.put("backupOwnerUserId", null);
        row.put("reviewerUserId", Rows.num(template.get("default_reviewer_user_id")));
        row.put("status", "NOT_STARTED");
        row.put("validFrom", null);
        row.put("expiryDate", dueDate.toString());
        row.put("actionDeadline", dueDate.minusDays(7).toString());
        row.put("noticePeriodDays", 7);
        row.put("autoRenew", 0);
        row.put("recurrenceTemplateId", templateId);
        row.put("actorId", Rows.num(template.get("default_owner_user_id")));
        core.insertItem(row);
        Map<String, Object> item = core.itemByNo(itemNo, workspaceId);
        Long itemId = Rows.num(item.get("id"));
        Map<String, Object> occurrence = new HashMap<>();
        occurrence.put("ws", workspaceId);
        occurrence.put("templateId", templateId);
        occurrence.put("itemId", itemId);
        occurrence.put("periodKey", periodKey);
        occurrence.put("dueDate", dueDate.toString());
        occurrence.put("status", "NOT_STARTED");
        reminder.insertOccurrence(occurrence);
        rebuildPlans(itemId, workspaceId);
        notify(workspaceId, Rows.num(template.get("default_owner_user_id")), "NEW_ASSIGNMENT",
                "notification.newAssignment", payload(item));
        audit.system(workspaceId, "OCCURRENCE_GENERATED", "ITEM", String.valueOf(itemId));
    }

    @Transactional
    public void updateOccurrence(Long id, Map<String, Object> body, Actor.Info a, boolean complete) {
        Map<String, Object> found = Rows.one(reminder.occurrenceById(id, a.workspaceId()));
        if (found == null || found.isEmpty()) {
            throw bad("id");
        }
        String reason = text(body.get("reason"));
        if (!complete && reason == null) {
            throw bad("reason");
        }
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("status", complete ? "COMPLETED" : "SKIPPED");
        row.put("reason", reason);
        row.put("itemId", found.get("itemId"));
        reminder.updateOccurrence(row);
        audit.record(a, complete ? "OCCURRENCE_COMPLETED" : "OCCURRENCE_SKIPPED",
                "OCCURRENCE", String.valueOf(id), found, null);
        if (complete) {
            Object templateId = found.get("templateId");
            if (templateId != null) {
                Map<String, Object> template = reminder.recurrenceTemplate(Rows.num(templateId), a.workspaceId());
                if (template != null) {
                    ensurePeriods(template, a.workspaceId(), 2);
                }
            }
        }
    }

    private void completeOccurrenceForItem(Long itemId, Long workspaceId) {
        Map<String, Object> occurrence = reminder.occurrenceOfItem(itemId);
        if (occurrence == null || occurrence.isEmpty()) {
            return;
        }
        Map<String, Object> row = new HashMap<>();
        row.put("id", Rows.num(occurrence.get("id")));
        row.put("status", "COMPLETED");
        row.put("reason", null);
        row.put("itemId", itemId);
        reminder.updateOccurrence(row);
        Map<String, Object> template = reminder.recurrenceTemplate(
                Rows.num(occurrence.get("template_id")), workspaceId);
        if (template != null) {
            ensurePeriods(template, workspaceId, 2);
        }
    }

    // ---------------------------------------------------------------- handover and CSV

    @Transactional
    public Map<String, Object> handover(Map<String, Object> body, Actor.Info a) {
        Long fromUser = Rows.num(body.get("fromUserId"));
        Long toUser = Rows.num(body.get("toUserId"));
        if (fromUser == null || toUser == null || fromUser.equals(toUser)) {
            throw bad("toUserId");
        }
        List<Map<String, Object>> items = new ArrayList<>();
        for (Long id : ids(body.get("itemIds"))) {
            Map<String, Object> item = core.findItem(Map.of("id", id, "ws", a.workspaceId()));
            if (item != null && !item.isEmpty()) {
                items.add(item);
            }
        }
        if (items.isEmpty()) {
            items = new ArrayList<>(reminder.itemsOwnedBy(a.workspaceId(), fromUser));
        }
        Map<String, Object> record = new HashMap<>();
        record.put("ws", a.workspaceId());
        record.put("fromUserId", fromUser);
        record.put("toUserId", toUser);
        record.put("reason", text(body.get("reason")));
        record.put("itemCount", items.size());
        record.put("actorId", a.userId());
        misc.insertHandover(record);
        long handoverId = core.lastId();
        for (Map<String, Object> item : items) {
            Long itemId = Rows.num(item.get("id"));
            reminder.reassignOwner(itemId, toUser, a.workspaceId());
            Map<String, Object> link = new HashMap<>();
            link.put("handoverId", handoverId);
            link.put("itemId", itemId);
            link.put("beforeOwnerId", fromUser);
            link.put("afterOwnerId", toUser);
            link.put("ws", a.workspaceId());
            misc.insertHandoverItem(link);
            activity(a, itemId, "OWNER_HANDED_OVER", fromUser, toUser, text(body.get("reason")));
            rebuildPlans(itemId, a.workspaceId());
        }
        notify(a.workspaceId(), toUser, "HANDOVER", "notification.handover",
                Map.of("title", items.size() + " items", "itemNo", String.valueOf(handoverId)));
        audit.record(a, "HANDOVER_CREATED", "HANDOVER", String.valueOf(handoverId), null, items.size());
        return Map.of("handoverId", handoverId, "itemCount", items.size());
    }

    @Transactional
    public Map<String, Object> csvImport(String content, String fileName, Actor.Info a) {
        List<List<String>> rows = CsvCodec.parse(content);
        List<Map<String, Object>> errors = new ArrayList<>();
        int success = 0;
        if (rows.isEmpty()) {
            errors.add(Map.of("line", 1, "error", "Empty file"));
        } else {
            List<String> header = rows.get(0).stream().map(String::toLowerCase).map(String::trim).toList();
            int title = header.indexOf("title");
            int expiry = header.indexOf("expiry_date");
            int action = header.indexOf("action_deadline");
            int notice = header.indexOf("notice_period_days");
            int category = header.indexOf("category");
            int owner = header.indexOf("owner_email");
            int description = header.indexOf("description");
            if (title < 0) {
                errors.add(Map.of("line", 1, "error", "Missing required column: title"));
            }
            for (int i = 1; i < rows.size() && title >= 0; i++) {
                List<String> cells = rows.get(i);
                String itemTitle = at(cells, title);
                String expiryDate = at(cells, expiry);
                if (itemTitle.isBlank() || (expiryDate != null && date(expiryDate) == null)) {
                    errors.add(Map.of("line", i + 1, "error", "Invalid title or expiry_date"));
                    continue;
                }
                try {
                    Map<String, Object> body = new HashMap<>();
                    body.put("title", itemTitle);
                    body.put("description", at(cells, description));
                    body.put("expiryDate", expiryDate);
                    body.put("actionDeadline", at(cells, action));
                    body.put("noticePeriodDays", integer(at(cells, notice), 0));
                    String categoryName = at(cells, category);
                    if (categoryName != null) {
                        for (Map<String, Object> c : core.categories(a.workspaceId())) {
                            if (categoryName.equalsIgnoreCase(Rows.str(c.get("name")))) {
                                body.put("categoryId", Rows.num(c.get("id")));
                                break;
                            }
                        }
                    }
                    String email = at(cells, owner);
                    if (email != null) {
                        body.put("ownerUserId", core.userIdByEmail(email));
                    }
                    body.put("departmentId", a.departmentId());
                    createItem(body, a);
                    success++;
                } catch (RuntimeException failure) {
                    errors.add(Map.of("line", i + 1, "error", failure.getMessage()));
                }
            }
        }
        Map<String, Object> task = new HashMap<>();
        task.put("ws", a.workspaceId());
        task.put("fileName", fileName == null ? "import.csv" : fileName);
        task.put("status", errors.isEmpty() ? "COMPLETED" : "COMPLETED");
        task.put("totalRows", Math.max(0, rows.size() - 1));
        task.put("successRows", success);
        task.put("failedRows", errors.size());
        task.put("reportKey", errors.isEmpty() ? null : "inline");
        task.put("actorId", a.userId());
        misc.insertImportTask(task);
        audit.record(a, "CSV_IMPORTED", "IMPORT", String.valueOf(task.get("fileName")), null,
                Map.of("success", success, "failed", errors.size()));
        return Map.of("total", Math.max(0, rows.size() - 1), "success", success,
                "failed", errors.size(), "errors", errors);
    }

    private String at(List<String> cells, int index) {
        if (index < 0 || index >= cells.size()) {
            return null;
        }
        String value = cells.get(index).trim();
        return value.isEmpty() ? null : value;
    }

    @Transactional
    public String csvExport(String scope, Long scopeId, boolean includeArchived, Actor.Info a) {
        Map<String, Object> p = params(a, Map.of("limit", 100000, "offset", 0));
        p.put("scopeId", scopeId);
        if (!includeArchived) {
            p.put("excludeArchived", true);
        }
        if ("DEPARTMENT".equals(scope) && scopeId != null) {
            p.put("departmentOnly", true);
        }
        if ("ITEM".equals(scope) && scopeId != null) {
            p.put("itemOnly", true);
        }
        List<Map<String, Object>> rows = misc.exportRows(p);
        StringBuilder csv = new StringBuilder();
        csv.append(CsvCodec.line("item_no", "title", "description", "status", "category", "department",
                "owner", "valid_from", "expiry_date", "action_deadline", "notice_period_days",
                "auto_renew", "created_at", "updated_at"));
        for (Map<String, Object> row : rows) {
            csv.append(CsvCodec.line(
                    Rows.str(row.get("item_no")), Rows.str(row.get("title")),
                    Rows.str(row.get("description")), Rows.str(row.get("status")),
                    Rows.str(row.get("category_name")), Rows.str(row.get("department_name")),
                    Rows.str(row.get("owner_name")),
                    dateString(row.get("valid_from")), dateString(row.get("expiry_date")),
                    dateString(row.get("action_deadline")), Rows.str(row.get("notice_period_days")),
                    Rows.str(row.get("auto_renew")),
                    String.valueOf(Rows.scalar(row.get("created_at"))),
                    String.valueOf(Rows.scalar(row.get("updated_at")))));
        }
        Map<String, Object> task = new HashMap<>();
        task.put("ws", a.workspaceId());
        task.put("scope", scope == null ? "WORKSPACE" : scope);
        task.put("scopeId", scopeId);
        task.put("locale", a.locale());
        task.put("rowCount", rows.size());
        task.put("fileKey", "inline");
        task.put("actorId", a.userId());
        misc.insertExportTask(task);
        audit.record(a, "CSV_EXPORTED", "EXPORT", String.valueOf(task.get("scope")), null, rows.size());
        return csv.toString();
    }

    // ---------------------------------------------------------------- extensions, calendar, attachments, reports

    public List<Map<String, Object>> extensions(Map<String, Object> query, Actor.Info a) {
        Map<String, Object> p = params(a, query);
        p.put("limit", Math.min(200, Math.max(1, integer(query.get("size"), 50))));
        p.put("offset", Math.max(0, integer(query.get("offset"), 0)));
        if (query.get("itemId") != null) {
            p.put("itemId", Rows.num(query.get("itemId")));
        }
        return Rows.list(extensions.extensions(p));
    }

    @Transactional
    public Map<String, Object> requestExtension(Map<String, Object> body, Actor.Info a) {
        Long itemId = Rows.num(body.get("itemId"));
        if (itemId == null) {
            throw bad("itemId");
        }
        Map<String, Object> item = core.findItem(Map.of("id", itemId, "ws", a.workspaceId()));
        if (item == null || item.isEmpty()) {
            throw bad("itemId");
        }
        LocalDate newDeadline = date(body.get("newDeadline"));
        if (newDeadline == null) {
            throw bad("newDeadline");
        }
        LocalDate oldDeadline = date(item.get("action_deadline"));
        if (oldDeadline == null) {
            oldDeadline = date(item.get("expiry_date"));
        }
        if (oldDeadline != null && !newDeadline.isAfter(oldDeadline)) {
            throw bad("newDeadline");
        }
        String reason = text(body.get("reason"));
        if (reason == null) {
            throw bad("reason");
        }
        Map<String, Object> row = new HashMap<>();
        row.put("ws", a.workspaceId());
        row.put("itemId", itemId);
        row.put("oldDeadline", oldDeadline == null ? null : oldDeadline.toString());
        row.put("newDeadline", newDeadline.toString());
        row.put("reason", reason);
        row.put("requesterId", a.userId());
        row.put("approverId", Rows.num(body.get("approverId")));
        extensions.insertExtension(row);
        Long approver = Rows.num(row.get("approverId"));
        if (approver != null) {
            notify(a.workspaceId(), approver, "EXTENSION_REQUESTED",
                    "notification.extensionRequested", payload(item));
        }
        activity(a, itemId, "EXTENSION_REQUESTED", oldDeadline, newDeadline, reason);
        audit.record(a, "EXTENSION_REQUESTED", "ITEM", String.valueOf(itemId), oldDeadline, newDeadline);
        return itemDetail(itemId, a);
    }

    @Transactional
    public Map<String, Object> decideExtension(Long id, Map<String, Object> body, Actor.Info a) {
        Map<String, Object> before = extensions.extension(id, a.workspaceId());
        if (before == null || before.isEmpty()) {
            throw bad("id");
        }
        String decision = text(body.get("decision"));
        boolean approve = "APPROVE".equalsIgnoreCase(decision) || "APPROVED".equalsIgnoreCase(decision);
        String note = text(body.get("note"));
        if (!approve && note == null) {
            throw bad("note");
        }
        extensions.decide(id, a.workspaceId(), approve ? "APPROVED" : "REJECTED", a.userId(), note);
        Long itemId = Rows.num(before.get("item_id"));
        String oldDeadline = dateString(before.get("old_deadline"));
        String newDeadline = dateString(before.get("new_deadline"));
        if (approve && itemId != null) {
            Map<String, Object> update = new HashMap<>();
            update.put("id", itemId);
            update.put("ws", a.workspaceId());
            update.put("actionDeadline", newDeadline);
            core.updateItem(update);
            reminder.supersedePlans(itemId);
            rebuildPlans(itemId, a.workspaceId());
            activity(a, itemId, "EXTENSION_APPROVED", oldDeadline, newDeadline, note);
        } else if (itemId != null) {
            activity(a, itemId, "EXTENSION_REJECTED", null, null, note);
        }
        audit.record(a, approve ? "EXTENSION_APPROVED" : "EXTENSION_REJECTED",
                "EXTENSION", String.valueOf(id), before, note);
        if (itemId != null) {
            Map<String, Object> item = core.findItem(Map.of("id", itemId, "ws", a.workspaceId()));
            if (item != null && !item.isEmpty()) {
                notify(a.workspaceId(), Rows.num(before.get("requester_user_id")),
                        approve ? "EXTENSION_APPROVED" : "EXTENSION_REJECTED",
                        approve ? "notification.extensionApproved" : "notification.extensionRejected",
                        payload(item));
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("extensionId", id);
        result.put("status", approve ? "APPROVED" : "REJECTED");
        return result;
    }

    public Map<String, Object> calendar(Map<String, Object> query, Actor.Info a) {
        ZoneId zone = zone(a.workspaceId());
        LocalDate today = LocalDate.now(zone);
        String month = Rows.str(query.get("month"));
        YearMonth target;
        if (month == null || month.isBlank()) {
            target = YearMonth.from(today);
        } else {
            try {
                target = YearMonth.parse(month);
            } catch (RuntimeException invalid) {
                throw bad("month");
            }
        }
        Map<String, Object> p = params(a, query);
        p.put("from", target.atDay(1).toString());
        p.put("to", target.atEndOfMonth().toString());
        int limit = 2000;
        p.put("limit", limit + 1);
        Map<String, Object> workspace = core.workspace(a.workspaceId());
        List<Map<String, Object>> items = core.calendarItems(p);
        boolean truncated = items.size() > limit;
        if (truncated) {
            items = items.subList(0, limit);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("month", target.toString());
        result.put("today", today.toString());
        result.put("weekStart", workspace == null ? "MONDAY" : workspace.get("week_start"));
        result.put("truncated", truncated);
        result.put("rows", Rows.list(items));
        return result;
    }

    public Map<String, Object> attachments(Map<String, Object> query, Actor.Info a) {
        Map<String, Object> p = params(a, query);
        p.put("limit", Math.min(200, Math.max(1, integer(query.get("size"), 50))));
        p.put("offset", Math.max(0, integer(query.get("offset"), 0)));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("rows", Rows.list(misc.allAttachments(p)));
        result.put("total", misc.countAttachments(p));
        result.put("stats", Rows.one(misc.attachmentStats(a.workspaceId())));
        result.put("byMime", Rows.list(misc.attachmentStatsByMime(a.workspaceId())));
        return result;
    }

    public Map<String, Object> departmentReport(String period, Actor.Info a) {
        ZoneId zone = zone(a.workspaceId());
        LocalDate today = LocalDate.now(zone);
        String key = period == null || period.isBlank() ? "MONTH" : period.toUpperCase(Locale.ROOT);
        LocalDate start = switch (key) {
            case "QUARTER" -> today.withDayOfMonth(1).minusMonths((today.getMonthValue() - 1) % 3);
            case "YEAR" -> today.withDayOfYear(1);
            default -> today.withDayOfMonth(1);
        };
        Map<String, Object> p = params(a, null);
        p.put("periodStart", start + " 00:00:00");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("period", key);
        result.put("periodStart", start.toString());
        result.put("departments", Rows.list(core.departmentReport(p)));
        result.put("categories", Rows.list(core.categoryReport(p)));
        result.put("owners", Rows.list(core.ownerReport(p)));
        return result;
    }
}
