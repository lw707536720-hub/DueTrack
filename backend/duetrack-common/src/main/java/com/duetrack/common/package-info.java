/**
 * Cross-cutting contracts shared by every DueTrack module.
 *
 * <p>This module intentionally has no third-party dependencies: it only exposes the unified
 * response envelope, error codes, the permission model, audit event types, the request-scoped
 * tenant context and UTC time helpers. It must never depend on a service module, on platform,
 * or on the web module.
 */
package com.duetrack.common;
