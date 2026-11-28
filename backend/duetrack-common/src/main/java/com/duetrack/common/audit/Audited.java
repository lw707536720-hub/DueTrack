package com.duetrack.common.audit;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks an application-layer use case whose invocation must be recorded as a user action.
 *
 * <p>The annotation is placed on service use cases rather than controllers so that internal
 * calls cannot bypass auditing. The aspect publishes an {@link AuditEvent}; persistence is
 * handled by the activity service after the surrounding transaction commits.
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Audited {

    /** Stable action name, for example ITEM_DATE_CHANGED. */
    String action();

    /** Stable target type, for example ITEM. */
    String targetType();

    /** Whether before/after value snapshots should be captured. */
    boolean captureDiff() default false;

    /** Optional method parameter name holding the user supplied change reason. */
    String remarkParameter() default "";
}
