package com.duetrack.web.business;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Converts raw MyBatis rows into JSON friendly camelCase maps. */
public final class Rows {

    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private Rows() {
    }

    public static List<Map<String, Object>> list(List<Map<String, Object>> raw) {
        List<Map<String, Object>> result = new ArrayList<>();
        if (raw != null) {
            for (Map<String, Object> row : raw) {
                result.add(one(row));
            }
        }
        return result;
    }

    public static Map<String, Object> one(Map<String, Object> raw) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (raw == null) {
            return result;
        }
        raw.forEach((key, value) -> result.put(camel(key), scalar(value)));
        return result;
    }

    public static Object scalar(Object value) {
        if (value instanceof Timestamp timestamp) {
            return timestamp.toLocalDateTime().format(DATE_TIME);
        }
        if (value instanceof java.sql.Date date) {
            return date.toLocalDate().toString();
        }
        if (value instanceof LocalDateTime dateTime) {
            return dateTime.format(DATE_TIME);
        }
        if (value instanceof LocalDate date) {
            return date.toString();
        }
        if (value instanceof byte[] bytes) {
            return new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
        }
        return value;
    }

    public static String camel(String name) {
        if (name == null || name.indexOf('_') < 0) {
            return name;
        }
        StringBuilder builder = new StringBuilder(name.length());
        boolean upper = false;
        for (char c : name.toCharArray()) {
            if (c == '_') {
                upper = true;
            } else {
                builder.append(upper ? Character.toUpperCase(c) : Character.toLowerCase(c));
                upper = false;
            }
        }
        return builder.toString();
    }

    public static String str(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    public static Long num(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number number) {
            return number.longValue();
        }
        try {
            return Long.parseLong(String.valueOf(value));
        } catch (NumberFormatException ignored) {
            return null;
        }
    }
}
