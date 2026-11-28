package com.duetrack.auth.infrastructure;

import com.duetrack.auth.api.UserAccount;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

/** Persistence for accounts, memberships and role permission lookup. */
@Mapper
public interface AppUserMapper {

    @Select("""
            SELECT u.id, u.email, u.display_name AS displayName, u.password_hash AS passwordHash,
                   u.status, u.locale, u.timezone,
                   m.workspace_id AS workspaceId, m.role_id AS roleId,
                   r.role_key AS roleKey, r.data_scope AS dataScope
            FROM app_user u
            JOIN workspace_member m ON m.user_id = u.id AND m.status = 'ACTIVE'
            JOIN workspace_role r ON r.id = m.role_id
            WHERE u.email = #{email} AND u.deleted_at IS NULL
            LIMIT 1
            """)
    UserAccount findByEmail(@Param("email") String email);

    /** Resolves the account inside one explicit workspace, used after switching workspaces. */
    @Select("""
            SELECT u.id, u.email, u.display_name AS displayName, u.password_hash AS passwordHash,
                   u.status, u.locale, u.timezone,
                   m.workspace_id AS workspaceId, m.role_id AS roleId,
                   r.role_key AS roleKey, r.data_scope AS dataScope
            FROM app_user u
            JOIN workspace_member m ON m.user_id = u.id AND m.status = 'ACTIVE'
            JOIN workspace_role r ON r.id = m.role_id
            WHERE u.email = #{email} AND u.deleted_at IS NULL AND m.workspace_id = #{workspaceId}
            LIMIT 1
            """)
    UserAccount findByEmailAndWorkspace(@Param("email") String email,
                                        @Param("workspaceId") Long workspaceId);

    /** Every active workspace the account belongs to, for the workspace switcher. */
    @Select("""
            SELECT m.workspace_id AS id, w.name AS name, w.timezone AS timezone, w.mode AS mode,
                   r.role_key AS roleKey
            FROM workspace_member m
            JOIN workspace w ON w.id = m.workspace_id
            JOIN workspace_role r ON r.id = m.role_id
            WHERE m.user_id = #{userId} AND m.status = 'ACTIVE'
            ORDER BY m.workspace_id
            """)
    List<Map<String, Object>> memberships(@Param("userId") Long userId);

    /** Guard for the switch endpoint: only an active membership may select a workspace. */
    @Select("""
            SELECT COUNT(*) FROM workspace_member
            WHERE user_id = #{userId} AND workspace_id = #{workspaceId} AND status = 'ACTIVE'
            """)
    int activeMembership(@Param("userId") Long userId, @Param("workspaceId") Long workspaceId);

    @Select("SELECT permission_code FROM role_permission WHERE role_id = #{roleId}")
    List<String> findPermissionCodes(@Param("roleId") Long roleId);

    @Update("""
            UPDATE app_user
            SET last_login_at = UTC_TIMESTAMP(3), failed_login_count = 0, locked_until = NULL
            WHERE email = #{email}
            """)
    void touchLogin(@Param("email") String email);

    @Select("SELECT COUNT(*) FROM app_user WHERE deleted_at IS NULL")
    long countUsers();

    @Select("SELECT id FROM workspace ORDER BY id LIMIT 1")
    Long firstWorkspaceId();

    @Select("""
            SELECT id FROM workspace_role
            WHERE workspace_id = #{workspaceId} AND role_key = 'WORKSPACE_ADMIN'
            LIMIT 1
            """)
    Long adminRoleId(@Param("workspaceId") Long workspaceId);

    @Insert("""
            INSERT INTO app_user (email, display_name, password_hash, status, locale, timezone,
                                  date_format, week_start, created_at, updated_at)
            VALUES (#{email}, #{displayName}, #{passwordHash}, 'ACTIVE', 'en', 'UTC',
                    'YYYY-MM-DD', 'MONDAY', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    void insertUser(@Param("email") String email,
                    @Param("displayName") String displayName,
                    @Param("passwordHash") String passwordHash);

    @Select("SELECT LAST_INSERT_ID()")
    long lastInsertId();

    @Insert("""
            INSERT INTO workspace_member (workspace_id, user_id, department_id, role_id, status,
                                          joined_at, created_at, updated_at)
            VALUES (#{workspaceId}, #{userId}, NULL, #{roleId}, 'ACTIVE',
                    UTC_TIMESTAMP(3), UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    void insertMember(@Param("workspaceId") Long workspaceId,
                      @Param("userId") Long userId,
                      @Param("roleId") Long roleId);
}
