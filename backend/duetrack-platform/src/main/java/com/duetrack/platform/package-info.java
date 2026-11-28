/**
 * Technical assembly for the whole application: Spring Security, CSRF, sessions, method level
 * authorization, AOP audit, data-scope interception, logging and MyBatis wiring.
 *
 * <p>This module depends on common only. It must never depend on a service module or on the
 * web module, and it must not contain business rules.
 */
package com.duetrack.platform;
