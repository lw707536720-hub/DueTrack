package com.duetrack.common.permission;

import java.util.ArrayList;
import java.util.List;

/**
 * Single source of permission codes for button, API and data permission layers.
 *
 * <p>A code is {@code feature:operation}, for example {@code item:update} or
 * {@code export:workspace}. The same catalogue feeds the {@code permission} table seed data,
 * Spring Security method annotations, the {@code /me/permissions} response and the Admin UI.
 * Features map to the FSD FS-01..FS-31 functional identifiers.
 */
public final class PermissionCode {

    public static final String USER = "user";
    public static final String DEPARTMENT = "department";
    public static final String MEMBER = "member";
    public static final String ROLE = "role";
    public static final String WORKSPACE = "workspace";
    public static final String SECURITY = "security";
    public static final String AUDIT = "audit";
    public static final String ITEM = "item";
    public static final String RECURRENCE = "recurrence";
    public static final String REMINDER = "reminder";
    public static final String NOTIFICATION = "notification";
    public static final String HANDOVER = "handover";
    public static final String ATTACHMENT = "attachment";
    public static final String IMPORT = "import";
    public static final String EXPORT = "export";
    public static final String REPORT = "report";
    public static final String ACCOUNT = "account";
    public static final String EXTENSION = "extension";
    public static final String LOCATION = "location";
    public static final String CONTACT = "contact";

    private static final List<String> FEATURES = List.of(
            USER, DEPARTMENT, MEMBER, ROLE, WORKSPACE, SECURITY, AUDIT,
            ITEM, RECURRENCE, REMINDER, NOTIFICATION, HANDOVER, ATTACHMENT,
            IMPORT, EXPORT, REPORT, ACCOUNT, EXTENSION, LOCATION, CONTACT);

    private PermissionCode() {
    }

    /** Composes a stable permission code from a feature and an operation. */
    public static String of(String feature, Operation operation) {
        return feature + ":" + operation.name().toLowerCase();
    }

    /** Full catalogue used to seed configurable permissions in Flyway V1. */
    public static List<String> catalogue() {
        List<String> codes = new ArrayList<>();
        for (String feature : FEATURES) {
            for (Operation operation : Operation.values()) {
                codes.add(of(feature, operation));
            }
        }
        return List.copyOf(codes);
    }
}
