package com.duetrack.web.business;

import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

/** SQL for reminder rules, plans, delivery logs, in-app notifications and recurrence. */
@Mapper
public interface ReminderMapper {

    @Select("""
            SELECT r.*, d.name AS department_name FROM reminder_rule r
            LEFT JOIN department d ON d.id = r.scope_id AND r.scope = 'DEPARTMENT'
            WHERE r.workspace_id = #{ws} ORDER BY r.is_default DESC, r.id
            """)
    List<Map<String, Object>> rules(@Param("ws") Long ws);

    @Select("SELECT * FROM reminder_rule WHERE id = #{id} AND workspace_id = #{ws}")
    Map<String, Object> rule(@Param("id") Long id, @Param("ws") Long ws);

    @Select("""
            SELECT * FROM reminder_rule WHERE workspace_id = #{p.ws}
              AND ((scope = 'ITEM' AND scope_id = #{p.itemId})
                OR (scope = 'TEMPLATE' AND scope_id = #{p.templateId})
                OR (scope = 'DEPARTMENT' AND scope_id = #{p.departmentId})
                OR scope = 'WORKSPACE')
            ORDER BY CASE scope WHEN 'ITEM' THEN 0 WHEN 'TEMPLATE' THEN 1
                                WHEN 'DEPARTMENT' THEN 2 ELSE 3 END LIMIT 1
            """)
    Map<String, Object> resolveRule(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT INTO reminder_rule (workspace_id, scope, scope_id, name, reminder_nodes, targets,
                                       overdue_repeat_days, channel, is_default, created_at, updated_at)
            VALUES (#{p.ws}, #{p.scope}, #{p.scopeId}, #{p.name}, #{p.nodes,jdbcType=VARCHAR},
                    #{p.targets,jdbcType=VARCHAR}, #{p.overdueRepeatDays},
                    COALESCE(#{p.channel}, 'IN_APP'),
                    #{p.isDefault}, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertRule(@Param("p") Map<String, Object> p);

    @Update("""
            UPDATE reminder_rule SET name = #{p.name}, reminder_nodes = #{p.nodes,jdbcType=VARCHAR},
                targets = #{p.targets,jdbcType=VARCHAR}, overdue_repeat_days = #{p.overdueRepeatDays},
                channel = COALESCE(#{p.channel}, channel),
                scope = #{p.scope}, scope_id = #{p.scopeId}, updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            """)
    int updateRule(@Param("p") Map<String, Object> p);

    @Delete("DELETE FROM reminder_rule WHERE id = #{id} AND workspace_id = #{ws} AND is_default = 0")
    int deleteRule(@Param("id") Long id, @Param("ws") Long ws);

    @Select("""
            <script>
            SELECT p.*, i.title AS item_title, i.item_no, i.owner_user_id, i.backup_owner_user_id,
                   i.reviewer_user_id, i.status AS item_status, r.name AS rule_name
            FROM reminder_plan p
            JOIN due_item i ON i.id = p.item_id
            LEFT JOIN reminder_rule r ON r.id = p.rule_id
            WHERE p.workspace_id = #{p.ws}
            <if test="p.itemId != null"> AND p.item_id = #{p.itemId} </if>
            <if test="p.status != null and p.status != ''"> AND p.status = #{p.status} </if>
            ORDER BY p.planned_at DESC
            LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> plans(@Param("p") Map<String, Object> p);

    @Select("""
            SELECT p.*, i.title AS item_title, i.item_no, i.owner_user_id, i.backup_owner_user_id,
                   i.reviewer_user_id, i.status AS item_status, i.expiry_date, i.action_deadline,
                   w.timezone AS workspace_timezone, r.channel AS rule_channel
            FROM reminder_plan p
            JOIN due_item i ON i.id = p.item_id
            JOIN workspace w ON w.id = p.workspace_id
            LEFT JOIN reminder_rule r ON r.id = p.rule_id
            WHERE p.status = 'PLANNED' AND p.planned_at <= #{now,jdbcType=VARCHAR}
            ORDER BY p.planned_at LIMIT 500
            """)
    List<Map<String, Object>> duePlans(@Param("now") String now);

    @Select("SELECT * FROM reminder_plan WHERE id = #{id}")
    Map<String, Object> plan(@Param("id") Long id);

    @Insert("""
            INSERT IGNORE INTO reminder_plan (workspace_id, item_id, occurrence_id, rule_id,
                                              planned_at, targets_json, status, idempotency_key, created_at)
            VALUES (#{p.ws}, #{p.itemId}, #{p.occurrenceId}, #{p.ruleId}, #{p.plannedAt,jdbcType=VARCHAR},
                    #{p.targets,jdbcType=VARCHAR}, 'PLANNED', #{p.key}, UTC_TIMESTAMP(3))
            """)
    int insertPlan(@Param("p") Map<String, Object> p);

    @Update("UPDATE reminder_plan SET status = #{status} WHERE id = #{id} AND status = 'PLANNED'")
    int updatePlanStatus(@Param("id") Long id, @Param("status") String status);

    @Update("UPDATE reminder_plan SET status = #{status} WHERE id = #{id} AND workspace_id = #{ws}")
    int forcePlanStatus(@Param("id") Long id, @Param("ws") Long ws, @Param("status") String status);

    @Update("UPDATE reminder_plan SET status = 'SUPERSEDED' WHERE item_id = #{itemId} AND status = 'PLANNED'")
    int supersedePlans(@Param("itemId") Long itemId);

    @Update("UPDATE reminder_plan SET status = 'SKIPPED' WHERE item_id = #{itemId} AND status = 'PLANNED'")
    int skipPlans(@Param("itemId") Long itemId);

    @Insert("""
            INSERT INTO reminder_log (workspace_id, plan_id, item_id, planned_at, sent_at, channel,
                                      result, error_code, error_msg, attempt_no, rendered_locale,
                                      rendered_content, created_at)
            VALUES (#{p.ws}, #{p.planId}, #{p.itemId}, #{p.plannedAt,jdbcType=VARCHAR},
                    UTC_TIMESTAMP(3), 'IN_APP', #{p.result}, #{p.errorCode}, #{p.errorMsg},
                    #{p.attemptNo}, #{p.locale}, #{p.content}, UTC_TIMESTAMP(3))
            """)
    int insertLog(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT l.*, i.title AS item_title, i.item_no FROM reminder_log l
            JOIN due_item i ON i.id = l.item_id
            WHERE l.workspace_id = #{p.ws}
            <if test="p.result != null and p.result != ''"> AND l.result = #{p.result} </if>
            <if test="p.itemId != null"> AND l.item_id = #{p.itemId} </if>
            ORDER BY l.id DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> logs(@Param("p") Map<String, Object> p);

    // ---------------------------------------------------------------- notifications

    @Select("""
            <script>
            SELECT n.* FROM notification n
            WHERE n.workspace_id = #{p.ws} AND n.user_id = #{p.userId}
            <if test="p.unread != null"> AND n.read_at IS NULL </if>
            <if test="p.type != null and p.type != ''"> AND n.type = #{p.type} </if>
            ORDER BY n.id DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> notifications(@Param("p") Map<String, Object> p);

    @Select("SELECT COUNT(*) FROM notification WHERE workspace_id = #{ws} AND user_id = #{userId} AND read_at IS NULL")
    long unreadCount(@Param("ws") Long ws, @Param("userId") Long userId);

    @Insert("""
            INSERT INTO notification (workspace_id, user_id, type, i18n_key, payload_json,
                                      is_mandatory, created_at)
            VALUES (#{p.ws}, #{p.userId}, #{p.type}, #{p.i18nKey}, #{p.payload,jdbcType=VARCHAR},
                    #{p.mandatory}, UTC_TIMESTAMP(3))
            """)
    int insertNotification(@Param("p") Map<String, Object> p);

    @Update("UPDATE notification SET read_at = UTC_TIMESTAMP(3) WHERE id = #{id} AND workspace_id = #{ws} AND user_id = #{userId} AND read_at IS NULL")
    int markRead(@Param("id") Long id, @Param("ws") Long ws, @Param("userId") Long userId);

    @Update("UPDATE notification SET read_at = UTC_TIMESTAMP(3) WHERE workspace_id = #{ws} AND user_id = #{userId} AND read_at IS NULL")
    int markAllRead(@Param("ws") Long ws, @Param("userId") Long userId);

    // ---------------------------------------------------------------- recurrence

    @Select("""
            SELECT t.*, c.name AS category_name, d.name AS department_name,
                   ou.display_name AS owner_name,
                   (SELECT COUNT(*) FROM due_item_occurrence o WHERE o.template_id = t.id) AS occurrence_count
            FROM recurrence_template t
            LEFT JOIN item_category c ON c.id = t.category_id
            LEFT JOIN department d ON d.id = t.department_id
            LEFT JOIN app_user ou ON ou.id = t.default_owner_user_id
            WHERE t.workspace_id = #{ws} ORDER BY t.id DESC
            """)
    List<Map<String, Object>> recurrenceTemplates(@Param("ws") Long ws);

    @Select("SELECT * FROM recurrence_template WHERE id = #{id} AND workspace_id = #{ws}")
    Map<String, Object> recurrenceTemplate(@Param("id") Long id, @Param("ws") Long ws);

    @Select("SELECT * FROM recurrence_template WHERE status = 'ACTIVE'")
    List<Map<String, Object>> activeTemplates();

    @Insert("""
            INSERT INTO recurrence_template (workspace_id, name, category_id, department_id, rrule,
                due_offset_days, default_owner_user_id, default_reviewer_user_id,
                default_reminder_rule_id, must_upload_evidence, completion_instruction,
                next_generate_at, status, created_at, updated_at)
            VALUES (#{p.ws}, #{p.name}, #{p.categoryId}, #{p.departmentId}, #{p.rrule},
                    #{p.dueOffsetDays}, #{p.ownerUserId}, #{p.reviewerUserId}, #{p.ruleId},
                    #{p.mustUploadEvidence}, #{p.completionInstruction}, #{p.nextGenerateAt,jdbcType=VARCHAR},
                    'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertRecurrenceTemplate(@Param("p") Map<String, Object> p);

    @Update("""
            UPDATE recurrence_template SET name = #{p.name}, rrule = #{p.rrule},
                status = #{p.status}, default_owner_user_id = #{p.ownerUserId},
                completion_instruction = #{p.completionInstruction}, updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            """)
    int updateRecurrenceTemplate(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT o.*, i.title AS item_title, i.item_no, i.status AS item_status,
                   t.name AS template_name FROM due_item_occurrence o
            LEFT JOIN due_item i ON i.id = o.item_id
            JOIN recurrence_template t ON t.id = o.template_id
            WHERE o.workspace_id = #{p.ws}
            <if test="p.templateId != null"> AND o.template_id = #{p.templateId} </if>
            ORDER BY o.due_date DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> occurrences(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM due_item_occurrence WHERE template_id = #{templateId} AND period_key = #{periodKey}")
    Map<String, Object> occurrenceByPeriod(@Param("templateId") Long templateId, @Param("periodKey") String periodKey);

    @Select("SELECT * FROM due_item_occurrence WHERE item_id = #{itemId} LIMIT 1")
    Map<String, Object> occurrenceOfItem(@Param("itemId") Long itemId);

    @Select("SELECT o.*, i.title AS item_title, i.item_no, i.status AS item_status, t.name AS template_name "
            + "FROM due_item_occurrence o LEFT JOIN due_item i ON i.id = o.item_id "
            + "JOIN recurrence_template t ON t.id = o.template_id "
            + "WHERE o.id = #{id} AND o.workspace_id = #{ws}")
    Map<String, Object> occurrenceById(@Param("id") Long id, @Param("ws") Long ws);

    @Insert("""
            INSERT IGNORE INTO due_item_occurrence (workspace_id, template_id, item_id, period_key,
                                                    due_date, status, created_at)
            VALUES (#{p.ws}, #{p.templateId}, #{p.itemId}, #{p.periodKey}, #{p.dueDate,jdbcType=VARCHAR},
                    #{p.status}, UTC_TIMESTAMP(3))
            """)
    int insertOccurrence(@Param("p") Map<String, Object> p);

    @Update("""
            UPDATE due_item_occurrence SET status = #{p.status}, completed_at = UTC_TIMESTAMP(3),
                skipped_reason = #{p.reason}, item_id = #{p.itemId}
            WHERE id = #{p.id}
            """)
    int updateOccurrence(@Param("p") Map<String, Object> p);

    @Select("SELECT COUNT(*) FROM due_item_occurrence WHERE template_id = #{templateId} AND status = 'NOT_STARTED'")
    long openOccurrences(@Param("templateId") Long templateId);

    // ---------------------------------------------------------------- handover

    @Select("""
            SELECT i.id, i.item_no, i.title, i.status, i.owner_user_id,
                   i.action_deadline, i.expiry_date,
                   DATEDIFF(COALESCE(i.action_deadline, i.expiry_date), CURDATE()) AS days_left
            FROM due_item i
            WHERE i.workspace_id = #{ws} AND i.owner_user_id = #{userId}
              AND i.status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')
            ORDER BY i.id
            """)
    List<Map<String, Object>> itemsOwnedBy(@Param("ws") Long ws, @Param("userId") Long userId);

    @Update("UPDATE due_item SET owner_user_id = #{toUser}, updated_at = UTC_TIMESTAMP(3) WHERE id = #{itemId} AND workspace_id = #{ws}")
    int reassignOwner(@Param("itemId") Long itemId, @Param("toUser") Long toUser, @Param("ws") Long ws);
}
