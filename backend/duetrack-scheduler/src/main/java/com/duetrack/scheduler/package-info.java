/**
 * Embedded Quartz scheduling layer.
 *
 * <p>Jobs are thin adapters that call service APIs; they never contain business rules and
 * never access mappers directly. Quartz uses a clustered JDBC JobStore in MySQL, so no
 * separate scheduler service and no Redis lock are required. Jobs run outside an HTTP request,
 * therefore they must use UTC cron expressions and never depend on LocaleContextHolder.
 */
package com.duetrack.scheduler;
