package com.duetrack.web.business;

import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

/** Workspace scoped SQL for organization, due items and dashboard aggregates. */
@Mapper
public interface CoreMapper {

    String RISK_COLUMN = """
            CASE WHEN i.owner_user_id IS NULL THEN 'UNASSIGNED'
                 WHEN i.status IN ('COMPLETED','CANCELLED','ARCHIVED') THEN 'NONE'
                 WHEN COALESCE(i.action_deadline, i.expiry_date) IS NULL THEN 'NONE'
                 WHEN COALESCE(i.action_deadline, i.expiry_date) &lt; #{p.today,jdbcType=VARCHAR} THEN 'OVERDUE'
                 WHEN COALESCE(i.action_deadline, i.expiry_date) &lt;= #{p.soon,jdbcType=VARCHAR} THEN 'DUE_SOON'
                 ELSE 'NONE' END
            """;

    @Select("SELECT LAST_INSERT_ID()")
    long lastId();

    @Select("SELECT id FROM app_user WHERE email = #{email} AND deleted_at IS NULL LIMIT 1")
    Long userIdByEmail(@Param("email") String email);

    @Select("SELECT locale, timezone FROM app_user WHERE id = #{id}")
    Map<String, Object> userPreferences(@Param("id") Long id);

    @Select("SELECT * FROM app_user WHERE id = #{id}")
    Map<String, Object> userById(@Param("id") Long id);

    @Update("UPDATE workspace_role SET export_allowed = #{allowed}, updated_at = UTC_TIMESTAMP(3) WHERE id = #{id} AND workspace_id = #{ws}")
    int updateRoleExport(@Param("id") Long id, @Param("ws") Long ws, @Param("allowed") Integer allowed);

    @Select("""
            SELECT department_id FROM workspace_member
            WHERE workspace_id = #{ws} AND user_id = #{uid} AND status = 'ACTIVE' LIMIT 1
            """)
    Long departmentIdOf(@Param("ws") Long ws, @Param("uid") Long uid);

    // ---------------------------------------------------------------- organization

    @Select("""
            <script>
            SELECT d.*,
                   (SELECT COUNT(*) FROM workspace_member m WHERE m.department_id = d.id AND m.status = 'ACTIVE') AS member_count,
                   (SELECT COUNT(*) FROM due_item i WHERE i.department_id = d.id AND i.status != 'ARCHIVED') AS item_count,
                   (SELECT u.display_name FROM app_user u WHERE u.id = d.manager_user_id) AS manager_name
            FROM department d
            WHERE d.workspace_id = #{p.ws}
            <if test="p.status != null and p.status != ''"> AND d.status = #{p.status} </if>
            ORDER BY d.status, d.name
            </script>
            """)
    List<Map<String, Object>> departments(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM department WHERE id = #{p.id} AND workspace_id = #{p.ws}")
    Map<String, Object> department(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT INTO department (workspace_id, name, code, description, manager_user_id,
                                    default_reviewer_user_id, status, created_at, updated_at)
            VALUES (#{p.ws}, #{p.name}, #{p.code}, #{p.description}, #{p.managerUserId},
                    #{p.defaultReviewerUserId}, 'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertDepartment(@Param("p") Map<String, Object> p);

    @Update("""
            UPDATE department SET name = #{p.name}, code = #{p.code}, description = #{p.description},
                manager_user_id = #{p.managerUserId}, default_reviewer_user_id = #{p.defaultReviewerUserId},
                status = #{p.status}, updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            """)
    int updateDepartment(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT u.id, u.email, u.display_name, u.status, u.locale, u.timezone,
                   u.last_login_at, u.locked_until, u.failed_login_count, u.created_at,
                   m.role_id, m.department_id, m.status AS member_status,
                   r.role_key, r.name AS role_name, d.name AS department_name,
                   (SELECT COUNT(*) FROM due_item i WHERE i.owner_user_id = u.id
                      AND i.workspace_id = #{p.ws} AND i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')) AS item_count
            FROM app_user u
            JOIN workspace_member m ON m.user_id = u.id AND m.workspace_id = #{p.ws}
            JOIN workspace_role r ON r.id = m.role_id
            LEFT JOIN department d ON d.id = m.department_id
            WHERE u.deleted_at IS NULL
            <if test="p.query != null and p.query != ''">
              AND (u.display_name LIKE CONCAT('%', #{p.query}, '%') OR u.email LIKE CONCAT('%', #{p.query}, '%'))
            </if>
            ORDER BY u.id
            </script>
            """)
    List<Map<String, Object>> users(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT INTO app_user (email, display_name, password_hash, status, locale, timezone,
                                  date_format, week_start, created_at, updated_at)
            VALUES (#{p.email}, #{p.displayName}, #{p.passwordHash},
                    COALESCE(#{p.status}, 'ACTIVE'), COALESCE(#{p.locale}, 'en'),
                    COALESCE(#{p.timezone}, 'UTC'), 'YYYY-MM-DD', 'MONDAY',
                    UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertUser(@Param("p") Map<String, Object> p);

    @Update("""
            <script>
            UPDATE app_user
            <set>
              <if test="p.displayName != null"> display_name = #{p.displayName}, </if>
              <if test="p.email != null"> email = #{p.email}, </if>
              <if test="p.status != null"> status = #{p.status}, </if>
              <if test="p.locale != null"> locale = #{p.locale}, </if>
              <if test="p.timezone != null"> timezone = #{p.timezone}, </if>
              <if test="p.passwordHash != null"> password_hash = #{p.passwordHash}, </if>
              <if test="p.unlock != null"> failed_login_count = 0, locked_until = NULL, </if>
              updated_at = UTC_TIMESTAMP(3)
            </set>
            WHERE id = #{p.id}
            </script>
            """)
    int updateUser(@Param("p") Map<String, Object> p);

    @Select("""
            SELECT m.*, u.email, u.display_name, u.status AS user_status,
                   r.role_key, r.name AS role_name, r.export_allowed, d.name AS department_name,
                   (SELECT COUNT(*) FROM due_item i WHERE i.owner_user_id = m.user_id
                      AND i.workspace_id = m.workspace_id) AS item_count
            FROM workspace_member m
            JOIN app_user u ON u.id = m.user_id
            JOIN workspace_role r ON r.id = m.role_id
            LEFT JOIN department d ON d.id = m.department_id
            WHERE m.workspace_id = #{p.ws}
            ORDER BY m.id
            """)
    List<Map<String, Object>> members(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT INTO workspace_member (workspace_id, user_id, department_id, role_id, status,
                                          invited_by, joined_at, created_at, updated_at)
            VALUES (#{p.ws}, #{p.userId}, #{p.departmentId}, #{p.roleId}, 'ACTIVE',
                    #{p.actorId}, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertMember(@Param("p") Map<String, Object> p);

    @Update("""
            UPDATE workspace_member SET department_id = #{p.departmentId}, role_id = #{p.roleId},
                status = #{p.status}, updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            """)
    int updateMember(@Param("p") Map<String, Object> p);

    /** Invited members turn active once they redeem their one-time link. */
    @Update("""
            UPDATE workspace_member
            SET status = 'ACTIVE', joined_at = COALESCE(joined_at, UTC_TIMESTAMP(3)),
                updated_at = UTC_TIMESTAMP(3)
            WHERE user_id = #{userId} AND status = 'INVITED'
            """)
    int activateMembership(@Param("userId") Long userId);

    @Select("""
            SELECT r.*, (SELECT COUNT(*) FROM workspace_member m WHERE m.role_id = r.id AND m.status = 'ACTIVE') AS member_count
            FROM workspace_role r WHERE r.workspace_id = #{ws} ORDER BY r.id
            """)
    List<Map<String, Object>> roles(@Param("ws") Long ws);

    @Select("SELECT permission_code FROM role_permission WHERE role_id = #{roleId} ORDER BY permission_code")
    List<String> rolePermissions(@Param("roleId") Long roleId);

    @Delete("DELETE rp FROM role_permission rp JOIN workspace_role r ON r.id = rp.role_id "
            + "WHERE rp.role_id = #{roleId} AND r.workspace_id = #{ws}")
    int deleteRolePermissions(@Param("roleId") Long roleId, @Param("ws") Long ws);

    @Insert("INSERT INTO role_permission (role_id, permission_code, created_at) "
            + "SELECT r.id, #{code}, UTC_TIMESTAMP(3) FROM workspace_role r "
            + "WHERE r.id = #{roleId} AND r.workspace_id = #{ws}")
    int insertRolePermission(@Param("roleId") Long roleId, @Param("code") String code, @Param("ws") Long ws);

    @Select("SELECT code, feature, operation FROM permission ORDER BY feature, operation")
    List<Map<String, Object>> permissions();

    @Select("SELECT * FROM workspace WHERE id = #{ws}")
    Map<String, Object> workspace(@Param("ws") Long ws);

    @Update("""
            UPDATE workspace SET name = #{p.name}, timezone = #{p.timezone}, locale = #{p.locale},
                date_format = #{p.dateFormat}, week_start = #{p.weekStart}, mode = #{p.mode},
                updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{p.ws}
            """)
    int updateWorkspace(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM workspace_setting WHERE workspace_id = #{ws}")
    Map<String, Object> settings(@Param("ws") Long ws);

    @Update("""
            INSERT INTO workspace_setting (workspace_id, settings_json, updated_by, updated_at)
            VALUES (#{p.ws}, #{p.json}, #{p.actorId}, UTC_TIMESTAMP(3))
            ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json),
                updated_by = VALUES(updated_by), updated_at = UTC_TIMESTAMP(3)
            """)
    int updateSettings(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM item_category WHERE workspace_id = #{ws} ORDER BY sort, id")
    List<Map<String, Object>> categories(@Param("ws") Long ws);

    @Select("SELECT * FROM tag WHERE workspace_id = #{ws} ORDER BY name")
    List<Map<String, Object>> tags(@Param("ws") Long ws);

    @Select("SELECT * FROM item_template WHERE workspace_id = #{ws} ORDER BY sort, id")
    List<Map<String, Object>> itemTemplates(@Param("ws") Long ws);

    @Insert("""
            INSERT INTO item_category (workspace_id, name, i18n_key, color, sort, is_system, created_at)
            VALUES (#{p.ws}, #{p.name}, #{p.name}, #{p.color}, #{p.sort}, 0, UTC_TIMESTAMP(3))
            """)
    int insertCategory(@Param("p") Map<String, Object> p);

    @Insert("INSERT INTO tag (workspace_id, name, created_at) VALUES (#{p.ws}, #{p.name}, UTC_TIMESTAMP(3))")
    int insertTag(@Param("p") Map<String, Object> p);

    // ---------------------------------------------------------------- due items

    @Select("""
            <script>
            SELECT i.*, c.name AS category_name, dp.name AS department_name,
                   ou.display_name AS owner_name, bu.display_name AS backup_owner_name,
                   ru.display_name AS reviewer_name, l.name AS location_name,
                   ec.name AS external_contact_name,
                   (SELECT COUNT(*) FROM item_attachment a WHERE a.item_id = i.id) AS attachment_count,
                   (SELECT COUNT(*) FROM due_item_watcher w WHERE w.item_id = i.id) AS watcher_count,
                   CASE WHEN i.status IN ('COMPLETED','CANCELLED','ARCHIVED') THEN NULL
                        WHEN COALESCE(i.action_deadline, i.expiry_date) IS NULL THEN NULL
                        ELSE DATEDIFF(COALESCE(i.action_deadline, i.expiry_date), #{p.today,jdbcType=VARCHAR})
                   END AS days_left,
            """ + RISK_COLUMN + """
                    AS risk
            FROM due_item i
            LEFT JOIN item_category c ON c.id = i.category_id
            LEFT JOIN department dp ON dp.id = i.department_id
            LEFT JOIN app_user ou ON ou.id = i.owner_user_id
            LEFT JOIN app_user bu ON bu.id = i.backup_owner_user_id
            LEFT JOIN app_user ru ON ru.id = i.reviewer_user_id
            LEFT JOIN `location` l ON l.id = i.location_id
            LEFT JOIN external_contact ec ON ec.id = i.external_contact_id
            WHERE i.workspace_id = #{p.ws} AND i.deleted_at IS NULL
            <if test="p.status != null and p.status != ''"> AND i.status = #{p.status} </if>
            <if test="p.excludeArchived != null"> AND i.status != 'ARCHIVED' </if>
            <if test="p.categoryId != null"> AND i.category_id = #{p.categoryId} </if>
            <if test="p.departmentId != null"> AND i.department_id = #{p.departmentId} </if>
            <if test="p.ownerId != null"> AND i.owner_user_id = #{p.ownerId} </if>
            <if test="p.locationId != null"> AND i.location_id = #{p.locationId} </if>
            <if test="p.templateId != null"> AND i.recurrence_template_id = #{p.templateId} </if>
            <if test="p.query != null and p.query != ''">
              AND (i.title LIKE CONCAT('%', #{p.query}, '%') OR i.item_no LIKE CONCAT('%', #{p.query}, '%'))
            </if>
            ${p.scopeSql}
            HAVING 1 = 1
            <if test="p.risk != null and p.risk != ''"> AND risk = #{p.risk} </if>
            ORDER BY ${p.orderBy}
            LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> listItems(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT COUNT(*) FROM (
              SELECT i.id,
            """ + RISK_COLUMN + """
                     AS risk
              FROM due_item i
              WHERE i.workspace_id = #{p.ws} AND i.deleted_at IS NULL
              <if test="p.status != null and p.status != ''"> AND i.status = #{p.status} </if>
              <if test="p.excludeArchived != null"> AND i.status != 'ARCHIVED' </if>
              <if test="p.categoryId != null"> AND i.category_id = #{p.categoryId} </if>
              <if test="p.departmentId != null"> AND i.department_id = #{p.departmentId} </if>
              <if test="p.ownerId != null"> AND i.owner_user_id = #{p.ownerId} </if>
              <if test="p.locationId != null"> AND i.location_id = #{p.locationId} </if>
              <if test="p.templateId != null"> AND i.recurrence_template_id = #{p.templateId} </if>
              <if test="p.query != null and p.query != ''">
                AND (i.title LIKE CONCAT('%', #{p.query}, '%') OR i.item_no LIKE CONCAT('%', #{p.query}, '%'))
              </if>
              ${p.scopeSql}
            ) counted
            <if test="p.risk != null and p.risk != ''"> WHERE counted.risk = #{p.risk} </if>
            </script>
            """)
    long countItems(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT i.*, c.name AS category_name, dp.name AS department_name,
                   ou.display_name AS owner_name, bu.display_name AS backup_owner_name,
                   ru.display_name AS reviewer_name, l.name AS location_name,
                   ec.name AS external_contact_name
            FROM due_item i
            LEFT JOIN item_category c ON c.id = i.category_id
            LEFT JOIN department dp ON dp.id = i.department_id
            LEFT JOIN app_user ou ON ou.id = i.owner_user_id
            LEFT JOIN app_user bu ON bu.id = i.backup_owner_user_id
            LEFT JOIN app_user ru ON ru.id = i.reviewer_user_id
            LEFT JOIN `location` l ON l.id = i.location_id
            LEFT JOIN external_contact ec ON ec.id = i.external_contact_id
            WHERE i.id = #{p.id} AND i.workspace_id = #{p.ws} AND i.deleted_at IS NULL
            <if test="p.scopeSql != null">${p.scopeSql}</if>
            </script>
            """)
    Map<String, Object> findItem(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM due_item WHERE item_no = #{no} AND workspace_id = #{ws}")
    Map<String, Object> itemByNo(@Param("no") String no, @Param("ws") Long ws);

    @Select("SELECT CONCAT('DT-', 1000 + COALESCE(MAX(id), 0) + 1) FROM due_item WHERE workspace_id = #{ws}")
    String nextItemNo(@Param("ws") Long ws);

    @Insert("""
            INSERT INTO due_item (workspace_id, item_no, title, description, category_id,
                                  department_id, owner_user_id, backup_owner_user_id, reviewer_user_id,
                                  status, valid_from, expiry_date, action_deadline, notice_period_days,
                                  auto_renew, location_id, external_contact_id, recurrence_template_id,
                                  predecessor_item_id,
                                  created_by, created_at, updated_at)
            VALUES (#{p.ws}, #{p.itemNo}, #{p.title}, #{p.description}, #{p.categoryId},
                    #{p.departmentId}, #{p.ownerUserId}, #{p.backupOwnerUserId}, #{p.reviewerUserId},
                    #{p.status}, #{p.validFrom,jdbcType=VARCHAR}, #{p.expiryDate,jdbcType=VARCHAR},
                    #{p.actionDeadline,jdbcType=VARCHAR}, #{p.noticePeriodDays}, #{p.autoRenew},
                    #{p.locationId}, #{p.externalContactId}, #{p.recurrenceTemplateId},
                    #{p.predecessorItemId},
                    #{p.actorId}, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertItem(@Param("p") Map<String, Object> p);

    /** Items that continue a given item (renewal chain successors), newest first. */
    @Select("""
            SELECT id, item_no, title, status, expiry_date, action_deadline
            FROM due_item
            WHERE predecessor_item_id = #{id} AND workspace_id = #{ws} AND deleted_at IS NULL
            ORDER BY id DESC
            """)
    List<Map<String, Object>> successorsOf(@Param("id") Long id, @Param("ws") Long ws);

    @Update("""
            <script>
            UPDATE due_item
            <set>
              <if test="p.title != null"> title = #{p.title}, </if>
              <if test="p.description != null"> description = #{p.description}, </if>
              <if test="p.categoryId != null"> category_id = #{p.categoryId}, </if>
              <if test="p.departmentId != null"> department_id = #{p.departmentId}, </if>
              <if test="p.hasOwner"> owner_user_id = #{p.ownerUserId}, </if>
              <if test="p.hasBackup"> backup_owner_user_id = #{p.backupOwnerUserId}, </if>
              <if test="p.hasReviewer"> reviewer_user_id = #{p.reviewerUserId}, </if>
              <if test="p.status != null"> status = #{p.status}, </if>
              <if test="p.validFrom != null"> valid_from = #{p.validFrom,jdbcType=VARCHAR}, </if>
              <if test="p.expiryDate != null"> expiry_date = #{p.expiryDate,jdbcType=VARCHAR}, </if>
              <if test="p.actionDeadline != null"> action_deadline = #{p.actionDeadline,jdbcType=VARCHAR}, </if>
              <if test="p.noticePeriodDays != null"> notice_period_days = #{p.noticePeriodDays}, </if>
              <if test="p.autoRenew != null"> auto_renew = #{p.autoRenew}, </if>
              <if test="p.cancelReason != null"> cancel_reason = #{p.cancelReason}, </if>
              <if test="p.hasLocation"> location_id = #{p.locationId}, </if>
              <if test="p.hasExternalContact"> external_contact_id = #{p.externalContactId}, </if>
              <if test="p.archivedAt != null"> archived_at = UTC_TIMESTAMP(3), </if>
              <if test="p.archivedFrom != null"> archived_from = #{p.archivedFrom}, </if>
              <if test="p.clearArchived != null"> archived_at = NULL, archived_from = NULL, </if>
              updated_at = UTC_TIMESTAMP(3)
            </set>
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            </script>
            """)
    int updateItem(@Param("p") Map<String, Object> p);

    @Delete("DELETE FROM due_item WHERE id = #{id} AND workspace_id = #{ws} AND status = 'DRAFT'")
    int deleteDraft(@Param("id") Long id, @Param("ws") Long ws);

    @Delete("""
            DELETE FROM due_item WHERE id = #{id} AND workspace_id = #{ws} AND status = 'DRAFT'
            """)
    int deleteItemLinks(@Param("id") Long id, @Param("ws") Long ws);

    @Update("""
            UPDATE due_item SET deleted_at = UTC_TIMESTAMP(3), updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{id} AND workspace_id = #{ws} AND status = 'DRAFT' AND deleted_at IS NULL
            """)
    int trashDraft(@Param("id") Long id, @Param("ws") Long ws);

    @Update("""
            UPDATE due_item SET deleted_at = NULL, updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{id} AND workspace_id = #{ws} AND deleted_at IS NOT NULL
            """)
    int recoverDraft(@Param("id") Long id, @Param("ws") Long ws);

    @Select("""
            <script>
            SELECT i.id, i.item_no, i.title, i.status, i.deleted_at, i.updated_at,
                   ou.display_name AS owner_name
            FROM due_item i
            LEFT JOIN app_user ou ON ou.id = i.owner_user_id
            WHERE i.workspace_id = #{p.ws} AND i.deleted_at IS NOT NULL
            ORDER BY i.deleted_at DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> trashedItems(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM due_item WHERE id = #{id} AND workspace_id = #{ws} AND deleted_at IS NOT NULL")
    Map<String, Object> trashedItem(@Param("id") Long id, @Param("ws") Long ws);

    @Insert("INSERT IGNORE INTO due_item_watcher (item_id, user_id, workspace_id, created_at) VALUES (#{p.itemId}, #{p.userId}, #{p.ws}, UTC_TIMESTAMP(3))")
    int insertWatcher(@Param("p") Map<String, Object> p);

    @Insert("INSERT IGNORE INTO due_item_tag (item_id, tag_id, workspace_id, created_at) VALUES (#{p.itemId}, #{p.tagId}, #{p.ws}, UTC_TIMESTAMP(3))")
    int insertItemTag(@Param("p") Map<String, Object> p);

    @Select("SELECT w.user_id, u.display_name FROM due_item_watcher w JOIN app_user u ON u.id = w.user_id WHERE w.item_id = #{itemId}")
    List<Map<String, Object>> watchers(@Param("itemId") Long itemId);

    @Select("SELECT t.id, t.name FROM due_item_tag x JOIN tag t ON t.id = x.tag_id WHERE x.item_id = #{itemId}")
    List<Map<String, Object>> itemTags(@Param("itemId") Long itemId);

    @Delete("DELETE FROM due_item_watcher WHERE item_id = #{itemId}")
    int clearWatchers(@Param("itemId") Long itemId);

    @Delete("DELETE FROM due_item_tag WHERE item_id = #{itemId}")
    int clearItemTags(@Param("itemId") Long itemId);

    // ---------------------------------------------------------------- aggregates

    @Select("""
            <script>
            SELECT
              (SELECT COUNT(*) FROM due_item i WHERE i.workspace_id = #{p.ws} AND i.status NOT IN ('CANCELLED','ARCHIVED') ${p.scopeSql}) AS total,
              (SELECT COUNT(*) FROM due_item i WHERE i.workspace_id = #{p.ws} AND i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
                 AND COALESCE(i.action_deadline, i.expiry_date) IS NOT NULL
                 AND COALESCE(i.action_deadline, i.expiry_date) &lt; #{p.today,jdbcType=VARCHAR} ${p.scopeSql}) AS overdue,
              (SELECT COUNT(*) FROM due_item i WHERE i.workspace_id = #{p.ws} AND i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
                 AND COALESCE(i.action_deadline, i.expiry_date) BETWEEN #{p.today,jdbcType=VARCHAR} AND #{p.soon,jdbcType=VARCHAR} ${p.scopeSql}) AS dueSoon,
              (SELECT COUNT(*) FROM due_item i WHERE i.workspace_id = #{p.ws} AND i.owner_user_id = #{p.userId}
                 AND i.status IN ('NOT_STARTED','IN_PROGRESS') ${p.scopeSql}) AS awaitingMe,
              (SELECT COUNT(*) FROM due_item i WHERE i.workspace_id = #{p.ws} AND i.status = 'PENDING_REVIEW' ${p.scopeSql}) AS pendingReview,
              (SELECT COUNT(*) FROM due_item i WHERE i.workspace_id = #{p.ws} AND i.status = 'COMPLETED'
                 AND i.updated_at &gt;= #{p.monthStart,jdbcType=VARCHAR} ${p.scopeSql}) AS completedMonth,
              (SELECT COUNT(*) FROM due_item i WHERE i.workspace_id = #{p.ws} AND i.owner_user_id IS NULL
                 AND i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED') ${p.scopeSql}) AS unassigned
            </script>
            """)
    Map<String, Object> dashboardStats(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT d.id, d.name, COUNT(i.id) AS total,
                   SUM(CASE WHEN i.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
                   SUM(CASE WHEN i.owner_user_id IS NULL THEN 1 ELSE 0 END) AS unassigned
            FROM department d
            LEFT JOIN due_item i ON i.department_id = d.id AND i.workspace_id = #{p.ws}
                 AND i.status NOT IN ('CANCELLED','ARCHIVED') ${p.scopeSql}
            WHERE d.workspace_id = #{p.ws} AND d.status = 'ACTIVE'
            GROUP BY d.id, d.name ORDER BY total DESC
            </script>
            """)
    List<Map<String, Object>> departmentDistribution(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT i.id, i.item_no, i.title, i.status, i.action_deadline, i.expiry_date,
                   i.owner_user_id, ou.display_name AS owner_name, dp.name AS department_name,
                   DATEDIFF(COALESCE(i.action_deadline, i.expiry_date), #{p.today,jdbcType=VARCHAR}) AS days_left,
            """ + RISK_COLUMN + """
                    AS risk
            FROM due_item i
            LEFT JOIN app_user ou ON ou.id = i.owner_user_id
            LEFT JOIN department dp ON dp.id = i.department_id
            WHERE i.workspace_id = #{p.ws} AND i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
            ${p.scopeSql}
            <if test="p.ownerOnly != null"> AND i.owner_user_id = #{p.userId} </if>
            <if test="p.reviewerOnly != null"> AND i.reviewer_user_id = #{p.userId} </if>
            <if test="p.watcherOnly != null">
              AND i.id IN (SELECT item_id FROM due_item_watcher WHERE user_id = #{p.userId})
            </if>
            <if test="p.pending != null"> AND i.status = 'PENDING_REVIEW' </if>
            HAVING 1 = 1
            ORDER BY CASE risk WHEN 'OVERDUE' THEN 0 WHEN 'UNASSIGNED' THEN 1 WHEN 'DUE_SOON' THEN 2 ELSE 3 END,
                     COALESCE(i.action_deadline, i.expiry_date) ASC
            LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> workItems(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT i.status, COUNT(*) AS total FROM due_item i
            WHERE i.workspace_id = #{p.ws} ${p.scopeSql} GROUP BY i.status
            </script>
            """)
    List<Map<String, Object>> statusBreakdown(@Param("p") Map<String, Object> p);

    // ---------------------------------------------------------------- locations and external contacts

    @Select("""
            <script>
            SELECT l.*,
                   (SELECT COUNT(*) FROM due_item i WHERE i.location_id = l.id AND i.status != 'ARCHIVED') AS item_count
            FROM `location` l
            WHERE l.workspace_id = #{p.ws}
            <if test="p.status != null and p.status != ''"> AND l.status = #{p.status} </if>
            ORDER BY l.status, l.name
            </script>
            """)
    List<Map<String, Object>> locations(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM `location` WHERE id = #{id} AND workspace_id = #{ws}")
    Map<String, Object> location(@Param("id") Long id, @Param("ws") Long ws);

    @Select("SELECT COUNT(*) FROM due_item WHERE location_id = #{id} AND workspace_id = #{ws}")
    long locationItemCount(@Param("id") Long id, @Param("ws") Long ws);

    @Insert("""
            INSERT INTO `location` (workspace_id, name, country, state, address, status, created_at, updated_at)
            VALUES (#{p.ws}, #{p.name}, #{p.country}, #{p.state}, #{p.address}, 'ACTIVE',
                    UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertLocation(@Param("p") Map<String, Object> p);

    @Update("""
            <script>
            UPDATE `location`
            <set>
              <if test="p.name != null"> name = #{p.name}, </if>
              <if test="p.country != null"> country = #{p.country}, </if>
              <if test="p.state != null"> state = #{p.state}, </if>
              <if test="p.address != null"> address = #{p.address}, </if>
              <if test="p.status != null"> status = #{p.status}, </if>
              updated_at = UTC_TIMESTAMP(3)
            </set>
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            </script>
            """)
    int updateLocation(@Param("p") Map<String, Object> p);

    @Delete("DELETE FROM `location` WHERE id = #{id} AND workspace_id = #{ws}")
    int deleteLocation(@Param("id") Long id, @Param("ws") Long ws);

    @Select("""
            <script>
            SELECT ec.*,
                   (SELECT COUNT(*) FROM due_item i WHERE i.external_contact_id = ec.id
                      AND i.status != 'ARCHIVED') AS item_count
            FROM external_contact ec
            WHERE ec.workspace_id = #{p.ws}
            <if test="p.status != null and p.status != ''"> AND ec.status = #{p.status} </if>
            ORDER BY ec.status, ec.name
            </script>
            """)
    List<Map<String, Object>> contacts(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM external_contact WHERE id = #{id} AND workspace_id = #{ws}")
    Map<String, Object> contact(@Param("id") Long id, @Param("ws") Long ws);

    @Select("SELECT COUNT(*) FROM due_item WHERE external_contact_id = #{id} AND workspace_id = #{ws}")
    long contactItemCount(@Param("id") Long id, @Param("ws") Long ws);

    @Insert("""
            INSERT INTO external_contact (workspace_id, name, email, phone, organization, status,
                                          created_at, updated_at)
            VALUES (#{p.ws}, #{p.name}, #{p.email}, #{p.phone}, #{p.organization}, 'ACTIVE',
                    UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertContact(@Param("p") Map<String, Object> p);

    @Update("""
            <script>
            UPDATE external_contact
            <set>
              <if test="p.name != null"> name = #{p.name}, </if>
              <if test="p.email != null"> email = #{p.email}, </if>
              <if test="p.phone != null"> phone = #{p.phone}, </if>
              <if test="p.organization != null"> organization = #{p.organization}, </if>
              <if test="p.status != null"> status = #{p.status}, </if>
              updated_at = UTC_TIMESTAMP(3)
            </set>
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            </script>
            """)
    int updateContact(@Param("p") Map<String, Object> p);

    @Delete("DELETE FROM external_contact WHERE id = #{id} AND workspace_id = #{ws}")
    int deleteContact(@Param("id") Long id, @Param("ws") Long ws);

    // ---------------------------------------------------------------- category and tag maintenance

    @Select("SELECT COUNT(*) FROM due_item WHERE category_id = #{id} AND workspace_id = #{ws}")
    long categoryItemCount(@Param("id") Long id, @Param("ws") Long ws);

    @Update("""
            UPDATE item_category SET name = #{p.name}, color = #{p.color}, sort = #{p.sort}
            WHERE id = #{p.id} AND workspace_id = #{p.ws} AND is_system = 0
            """)
    int updateCategory(@Param("p") Map<String, Object> p);

    @Delete("DELETE FROM item_category WHERE id = #{id} AND workspace_id = #{ws} AND is_system = 0")
    int deleteCategory(@Param("id") Long id, @Param("ws") Long ws);

    @Select("SELECT COUNT(*) FROM due_item_tag WHERE tag_id = #{id}")
    long tagItemCount(@Param("id") Long id);

    @Update("UPDATE tag SET name = #{p.name} WHERE id = #{p.id} AND workspace_id = #{p.ws}")
    int updateTag(@Param("p") Map<String, Object> p);

    @Delete("DELETE FROM due_item_tag WHERE tag_id = #{id}")
    int clearTagLinks(@Param("id") Long id);

    @Delete("DELETE FROM tag WHERE id = #{id} AND workspace_id = #{ws}")
    int deleteTag(@Param("id") Long id, @Param("ws") Long ws);

    // ---------------------------------------------------------------- calendar and reports

    @Select("""
            <script>
            SELECT i.id, i.item_no, i.title, i.status, i.expiry_date, i.action_deadline,
                   i.owner_user_id, ou.display_name AS owner_name, c.name AS category_name,
                   dp.name AS department_name, l.name AS location_name,
            """ + RISK_COLUMN + """
                    AS risk
            FROM due_item i
            LEFT JOIN app_user ou ON ou.id = i.owner_user_id
            LEFT JOIN item_category c ON c.id = i.category_id
            LEFT JOIN department dp ON dp.id = i.department_id
            LEFT JOIN `location` l ON l.id = i.location_id
            WHERE i.workspace_id = #{p.ws} AND i.deleted_at IS NULL
              AND i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
              AND (
                    (i.action_deadline BETWEEN #{p.from,jdbcType=VARCHAR} AND #{p.to,jdbcType=VARCHAR})
                 OR (i.expiry_date BETWEEN #{p.from,jdbcType=VARCHAR} AND #{p.to,jdbcType=VARCHAR})
                 OR (COALESCE(i.action_deadline, i.expiry_date) &lt; #{p.from,jdbcType=VARCHAR})
              )
            <if test="p.status != null and p.status != ''"> AND i.status = #{p.status} </if>
            <if test="p.excludeArchived != null"> AND i.status != 'ARCHIVED' </if>
            <if test="p.categoryId != null"> AND i.category_id = #{p.categoryId} </if>
            <if test="p.departmentId != null"> AND i.department_id = #{p.departmentId} </if>
            <if test="p.ownerId != null"> AND i.owner_user_id = #{p.ownerId} </if>
            <if test="p.locationId != null"> AND i.location_id = #{p.locationId} </if>
            <if test="p.query != null and p.query != ''">
              AND (i.title LIKE CONCAT('%', #{p.query}, '%') OR i.item_no LIKE CONCAT('%', #{p.query}, '%'))
            </if>
            ${p.scopeSql}
            HAVING 1 = 1
            <if test="p.risk != null and p.risk != ''"> AND risk = #{p.risk} </if>
            ORDER BY COALESCE(i.action_deadline, i.expiry_date), i.id
            LIMIT #{p.limit}
            </script>
            """)
    List<Map<String, Object>> calendarItems(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT d.id, d.name,
                   COUNT(i.id) AS total,
                   SUM(CASE WHEN i.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
                   SUM(CASE WHEN i.status = 'COMPLETED' AND i.action_deadline IS NOT NULL
                     AND DATE(i.updated_at) &lt;= i.action_deadline THEN 1 ELSE 0 END) AS completed_on_time,
                   SUM(CASE WHEN i.status = 'COMPLETED' AND i.action_deadline IS NOT NULL
                     AND DATE(i.updated_at) &gt; i.action_deadline THEN 1 ELSE 0 END) AS completed_late,
                   SUM(CASE WHEN i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
                     AND COALESCE(i.action_deadline, i.expiry_date) &lt; #{p.today,jdbcType=VARCHAR}
                     THEN 1 ELSE 0 END) AS overdue,
                   SUM(CASE WHEN i.status IN ('NOT_STARTED','IN_PROGRESS','PENDING_REVIEW')
                     THEN 1 ELSE 0 END) AS in_progress,
                   SUM(CASE WHEN i.owner_user_id IS NULL THEN 1 ELSE 0 END) AS unassigned
            FROM department d
            LEFT JOIN due_item i ON i.department_id = d.id AND i.workspace_id = #{p.ws}
                 AND i.status NOT IN ('CANCELLED','ARCHIVED')
                 <if test="p.periodStart != null"> AND i.created_at &gt;= #{p.periodStart} </if>
                 ${p.scopeSql}
            WHERE d.workspace_id = #{p.ws} AND d.status = 'ACTIVE'
            GROUP BY d.id, d.name ORDER BY total DESC
            </script>
            """)
    List<Map<String, Object>> departmentReport(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT COALESCE(c.name, 'Uncategorized') AS name, COUNT(i.id) AS total,
                   SUM(CASE WHEN i.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
                   SUM(CASE WHEN i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
                     AND COALESCE(i.action_deadline, i.expiry_date) &lt; #{p.today,jdbcType=VARCHAR}
                     THEN 1 ELSE 0 END) AS overdue
            FROM due_item i
            LEFT JOIN item_category c ON c.id = i.category_id
            WHERE i.workspace_id = #{p.ws} AND i.status NOT IN ('CANCELLED','ARCHIVED') ${p.scopeSql}
            GROUP BY c.id, c.name ORDER BY total DESC LIMIT 20
            </script>
            """)
    List<Map<String, Object>> categoryReport(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT COALESCE(ou.display_name, 'Unassigned') AS name, COUNT(i.id) AS total,
                   SUM(CASE WHEN i.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
                   SUM(CASE WHEN i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
                     AND COALESCE(i.action_deadline, i.expiry_date) &lt; #{p.today,jdbcType=VARCHAR}
                     THEN 1 ELSE 0 END) AS overdue
            FROM due_item i
            LEFT JOIN app_user ou ON ou.id = i.owner_user_id
            WHERE i.workspace_id = #{p.ws} AND i.status NOT IN ('CANCELLED','ARCHIVED') ${p.scopeSql}
            GROUP BY ou.id, ou.display_name ORDER BY total DESC LIMIT 20
            </script>
            """)
    List<Map<String, Object>> ownerReport(@Param("p") Map<String, Object> p);
}
