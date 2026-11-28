package com.duetrack.platform.logging;

import java.util.regex.Pattern;

/** Removes credentials and personal values before anything reaches the application log. */
public final class LogSanitizer {

    private static final Pattern PASSWORD = Pattern.compile("(?i)(password|passwd|secret|token|authorization)=?[\\\"']?\\s*[:=]?\\s*[^\\s,}&\\\"']+");
    private static final Pattern EMAIL = Pattern.compile("(?<=.{2})[^@\\s]+(?=@[^\\s]+)");

    private LogSanitizer() {
    }

    /** Masks secret values and partially masks the local part of an email address. */
    public static String sanitize(String message) {
        if (message == null) {
            return null;
        }
        String masked = PASSWORD.matcher(message).replaceAll("$1=[REDACTED]");
        return EMAIL.matcher(masked).replaceAll(match -> maskLocalPart(match.group()));
    }

    private static String maskLocalPart(String localPart) {
        return localPart.charAt(0) + "***";
    }
}
