/**
 * Workspace domain: workspace, timezone, locale, date format and workspace settings.
 *
 * <p>Four layers: api (contracts exposed to web, scheduler and other services), application
 * (use cases, transactions, permission checks), domain (entities and rules), infrastructure
 * (mappers and adapters). Cross-module calls go through api only.
 *
 * <p>Architecture skeleton only; business logic is added after architecture sign-off.
 */
package com.duetrack.workspace;
