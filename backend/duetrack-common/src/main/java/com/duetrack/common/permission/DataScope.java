package com.duetrack.common.permission;

/**
 * Data permission scope. The server resolves the scope from the session, never from a request
 * parameter, and the MyBatis data-scope interceptor turns it into SQL predicates.
 */
public enum DataScope {
    /** All rows of the current workspace. */
    WORKSPACE,
    /** Rows of the member's department inside the current workspace. */
    DEPARTMENT,
    /** Rows owned by, or assigned to, the current user. */
    SELF,
    /** Rows explicitly granted to the current user (watchers, reviewers, viewers). */
    GRANTED
}
