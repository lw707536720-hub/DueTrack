/**
 * Authentication domain: login, password reset, lockout and permission snapshot loading.
 *
 * <p>Four layers: api, application, domain, infrastructure. Permission changes must
 * invalidate the permission cache immediately. Architecture skeleton only.
 */
package com.duetrack.auth;
