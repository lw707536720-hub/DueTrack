package com.duetrack.common.time;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;

/**
 * The single conversion entry point between business dates and UTC instants.
 *
 * <p>The JVM default time zone and the server operating system time zone must never take part
 * in business calculations. Business dates are DATE values interpreted in the workspace IANA
 * time zone; instant fields are stored as UTC DATETIME(3).
 */
public final class TimeZoneService {

    private static final LocalTime END_OF_BUSINESS_DAY = LocalTime.of(23, 59, 59);

    private TimeZoneService() {
    }

    /** Expands a plain business date to 23:59:59 in the workspace zone, then converts it to UTC. */
    public static Instant endOfBusinessDay(LocalDate businessDate, java.time.ZoneId workspaceZone) {
        return businessDate.atTime(END_OF_BUSINESS_DAY).atZone(workspaceZone).toInstant();
    }

    /** Returns the current UTC instant. Never uses the operating system default time zone. */
    public static Instant nowUtc() {
        return Instant.now();
    }

    /** Converts a UTC instant into a business date using the workspace time zone. */
    public static LocalDate toBusinessDate(Instant instant, java.time.ZoneId workspaceZone) {
        return instant.atZone(workspaceZone).toLocalDate();
    }

    /** UTC is the only zone used for persistence. */
    public static ZoneOffset storageZone() {
        return ZoneOffset.UTC;
    }
}
