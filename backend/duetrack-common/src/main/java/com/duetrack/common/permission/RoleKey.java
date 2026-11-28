package com.duetrack.common.permission;

/**
 * Built-in role keys. With configurable permissions (FSD D-02 moved to P0) these keys seed the
 * {@code role} table; the effective permission set is read from {@code role_permission}.
 */
public enum RoleKey {
    WORKSPACE_ADMIN,
    DEPT_MANAGER,
    MEMBER,
    VIEWER
}
