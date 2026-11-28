package com.duetrack.web.business;

import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.Map;

/** SQL for audit, item activity, attachments, handovers and CSV task bookkeeping. */
@Mapper
public interface MiscMapper {

    @Insert("""
            INSERT INTO audit_log (workspace_id, actor_user_id, actor_name_snapshot, action,
                                   target_type, target_id, before_json, after_json, ip,
                                   user_agent, trace_id, created_at)
            VALUES (#{p.ws}, #{p.actorId}, #{p.actorName}, #{p.action}, #{p.targetType},
                    #{p.targetId}, #{p.beforeJson,jdbcType=VARCHAR}, #{p.afterJson,jdbcType=VARCHAR},
                    #{p.ip}, #{p.userAgent}, #{p.traceId}, UTC_TIMESTAMP(3))
            """)
    int insertAudit(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT a.* FROM audit_log a
            WHERE (a.workspace_id = #{p.ws} OR a.workspace_id IS NULL)
            <if test="p.action != null and p.action != ''"> AND a.action = #{p.action} </if>
            <if test="p.actorUserId != null"> AND a.actor_user_id = #{p.actorUserId} </if>
            <if test="p.targetType != null and p.targetType != ''"> AND a.target_type = #{p.targetType} </if>
            <if test="p.from != null and p.from != ''">
              AND a.created_at &gt;= #{p.from,jdbcType=VARCHAR}
            </if>
            <if test="p.to != null and p.to != ''">
              AND a.created_at &lt;= #{p.to,jdbcType=VARCHAR}
            </if>
            <if test="p.query != null and p.query != ''">
              AND (a.action LIKE CONCAT('%', #{p.query}, '%') OR a.actor_name_snapshot LIKE CONCAT('%', #{p.query}, '%')
                   OR a.target_id LIKE CONCAT('%', #{p.query}, '%'))
            </if>
            ORDER BY a.id DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> audits(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT INTO item_activity (workspace_id, item_id, actor_user_id, actor_name_snapshot,
                                       action, before_json, after_json, remark, created_at)
            VALUES (#{p.ws}, #{p.itemId}, #{p.actorId}, #{p.actorName}, #{p.action},
                    #{p.beforeJson,jdbcType=VARCHAR}, #{p.afterJson,jdbcType=VARCHAR},
                    #{p.remark}, UTC_TIMESTAMP(3))
            """)
    int insertActivity(@Param("p") Map<String, Object> p);

    @Select("""
            SELECT a.* FROM item_activity a
            WHERE a.item_id = #{itemId} AND a.workspace_id = #{ws}
            ORDER BY a.id DESC LIMIT 200
            """)
    List<Map<String, Object>> activities(@Param("itemId") Long itemId, @Param("ws") Long ws);

    @Select("SELECT * FROM item_attachment WHERE item_id = #{itemId} AND workspace_id = #{ws} ORDER BY id DESC")
    List<Map<String, Object>> attachments(@Param("itemId") Long itemId, @Param("ws") Long ws);

    @Select("SELECT * FROM item_attachment WHERE id = #{id} AND workspace_id = #{ws}")
    Map<String, Object> attachment(@Param("id") Long id, @Param("ws") Long ws);

    @Select("SELECT * FROM item_attachment WHERE storage_key = #{key} AND workspace_id = #{ws}")
    Map<String, Object> attachmentByKey(@Param("key") String key, @Param("ws") Long ws);

    @Insert("""
            INSERT INTO item_attachment (workspace_id, item_id, file_name, mime, size_bytes,
                                         storage_key, sha256, category, uploaded_by, uploaded_at)
            VALUES (#{p.ws}, #{p.itemId}, #{p.fileName}, #{p.mime}, #{p.sizeBytes},
                    #{p.storageKey}, #{p.sha256}, #{p.category}, #{p.actorId}, UTC_TIMESTAMP(3))
            """)
    int insertAttachment(@Param("p") Map<String, Object> p);

    @Delete("DELETE FROM item_attachment WHERE id = #{id} AND workspace_id = #{ws}")
    int deleteAttachment(@Param("id") Long id, @Param("ws") Long ws);

    @Select("""
            SELECT h.*, fu.display_name AS from_name, tu.display_name AS to_name,
                   cu.display_name AS created_by_name
            FROM handover_record h
            LEFT JOIN app_user fu ON fu.id = h.from_user_id
            LEFT JOIN app_user tu ON tu.id = h.to_user_id
            LEFT JOIN app_user cu ON cu.id = h.created_by
            WHERE h.workspace_id = #{ws} ORDER BY h.id DESC
            """)
    List<Map<String, Object>> handovers(@Param("ws") Long ws);

    @Insert("""
            INSERT INTO handover_record (workspace_id, from_user_id, to_user_id, reason, notified,
                                         item_count, created_by, created_at)
            VALUES (#{p.ws}, #{p.fromUserId}, #{p.toUserId}, #{p.reason}, 1,
                    #{p.itemCount}, #{p.actorId}, UTC_TIMESTAMP(3))
            """)
    int insertHandover(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT IGNORE INTO handover_item (handover_id, item_id, before_owner_id, after_owner_id, workspace_id)
            VALUES (#{p.handoverId}, #{p.itemId}, #{p.beforeOwnerId}, #{p.afterOwnerId}, #{p.ws})
            """)
    int insertHandoverItem(@Param("p") Map<String, Object> p);

    @Select("""
            SELECT hi.*, i.item_no, i.title FROM handover_item hi
            JOIN due_item i ON i.id = hi.item_id
            WHERE hi.handover_id = #{handoverId} AND hi.workspace_id = #{ws}
            """)
    List<Map<String, Object>> handoverItems(@Param("handoverId") Long handoverId, @Param("ws") Long ws);

    @Insert("""
            INSERT INTO import_task (workspace_id, file_name, status, total_rows, success_rows,
                                     failed_rows, report_key, created_by, created_at)
            VALUES (#{p.ws}, #{p.fileName}, #{p.status}, #{p.totalRows}, #{p.successRows},
                    #{p.failedRows}, #{p.reportKey}, #{p.actorId}, UTC_TIMESTAMP(3))
            """)
    int insertImportTask(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM import_task WHERE workspace_id = #{ws} ORDER BY id DESC LIMIT 50")
    List<Map<String, Object>> importTasks(@Param("ws") Long ws);

    @Insert("""
            INSERT INTO export_task (workspace_id, scope, scope_id, locale, row_count, status,
                                     file_key, created_by, created_at)
            VALUES (#{p.ws}, #{p.scope}, #{p.scopeId}, #{p.locale}, #{p.rowCount}, 'COMPLETED',
                    #{p.fileKey}, #{p.actorId}, UTC_TIMESTAMP(3))
            """)
    int insertExportTask(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM export_task WHERE workspace_id = #{ws} ORDER BY id DESC LIMIT 50")
    List<Map<String, Object>> exportTasks(@Param("ws") Long ws);

    @Select("""
            <script>
            SELECT i.*, c.name AS category_name, dp.name AS department_name,
                   ou.display_name AS owner_name FROM due_item i
            LEFT JOIN item_category c ON c.id = i.category_id
            LEFT JOIN department dp ON dp.id = i.department_id
            LEFT JOIN app_user ou ON ou.id = i.owner_user_id
            WHERE i.workspace_id = #{p.ws}
            <if test="p.departmentOnly != null"> AND i.department_id = #{p.scopeId} </if>
            <if test="p.itemOnly != null"> AND i.id = #{p.scopeId} </if>
            <if test="p.excludeArchived != null"> AND i.status != 'ARCHIVED' </if>
            ${p.scopeSql}
            ORDER BY i.id
            </script>
            """)
    List<Map<String, Object>> exportRows(@Param("p") Map<String, Object> p);

    @Select("SELECT id FROM workspace_member WHERE workspace_id = #{ws} AND user_id = #{userId} AND status = 'ACTIVE'")
    Long activeMember(@Param("ws") Long ws, @Param("userId") Long userId);

    @Select("""
            <script>
            SELECT a.*, i.item_no, i.title AS item_title, u.display_name AS uploaded_by_name
            FROM item_attachment a
            LEFT JOIN due_item i ON i.id = a.item_id
            LEFT JOIN app_user u ON u.id = a.uploaded_by
            WHERE a.workspace_id = #{p.ws}
            <if test="p.query != null and p.query != ''">
              AND (a.file_name LIKE CONCAT('%', #{p.query}, '%')
                   OR i.item_no LIKE CONCAT('%', #{p.query}, '%')
                   OR i.title LIKE CONCAT('%', #{p.query}, '%'))
            </if>
            <if test="p.category != null and p.category != ''"> AND a.category = #{p.category} </if>
            ORDER BY a.id DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> allAttachments(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT COUNT(*) FROM item_attachment a
            LEFT JOIN due_item i ON i.id = a.item_id
            WHERE a.workspace_id = #{p.ws}
            <if test="p.query != null and p.query != ''">
              AND (a.file_name LIKE CONCAT('%', #{p.query}, '%')
                   OR i.item_no LIKE CONCAT('%', #{p.query}, '%')
                   OR i.title LIKE CONCAT('%', #{p.query}, '%'))
            </if>
            <if test="p.category != null and p.category != ''"> AND a.category = #{p.category} </if>
            </script>
            """)
    long countAttachments(@Param("p") Map<String, Object> p);

    @Select("""
            SELECT COUNT(*) AS total, COALESCE(SUM(size_bytes), 0) AS bytes
            FROM item_attachment WHERE workspace_id = #{ws}
            """)
    Map<String, Object> attachmentStats(@Param("ws") Long ws);

    @Select("""
            SELECT mime, COUNT(*) AS total, COALESCE(SUM(size_bytes), 0) AS bytes
            FROM item_attachment WHERE workspace_id = #{ws}
            GROUP BY mime ORDER BY total DESC LIMIT 12
            """)
    List<Map<String, Object>> attachmentStatsByMime(@Param("ws") Long ws);
}
