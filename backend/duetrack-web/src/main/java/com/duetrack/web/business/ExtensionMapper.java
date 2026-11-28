package com.duetrack.web.business;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

/** SQL for deadline extension requests and their approval trail. */
@Mapper
public interface ExtensionMapper {

    @Select("""
            <script>
            SELECT e.*, i.item_no, i.title AS item_title, i.status AS item_status,
                   ru.display_name AS requester_name, au.display_name AS approver_name
            FROM extension_request e
            JOIN due_item i ON i.id = e.item_id
            LEFT JOIN app_user ru ON ru.id = e.requester_user_id
            LEFT JOIN app_user au ON au.id = e.approver_user_id
            WHERE e.workspace_id = #{p.ws}
            <if test="p.status != null and p.status != ''"> AND e.status = #{p.status} </if>
            <if test="p.itemId != null"> AND e.item_id = #{p.itemId} </if>
            ORDER BY e.id DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> extensions(@Param("p") Map<String, Object> p);

    @Select("SELECT * FROM extension_request WHERE id = #{id} AND workspace_id = #{ws}")
    Map<String, Object> extension(@Param("id") Long id, @Param("ws") Long ws);

    @Insert("""
            INSERT INTO extension_request (workspace_id, item_id, old_deadline, new_deadline, reason,
                                           requester_user_id, approver_user_id, status, created_at, updated_at)
            VALUES (#{p.ws}, #{p.itemId}, #{p.oldDeadline,jdbcType=VARCHAR}, #{p.newDeadline,jdbcType=VARCHAR},
                    #{p.reason}, #{p.requesterId}, #{p.approverId}, 'PENDING',
                    UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
            """)
    int insertExtension(@Param("p") Map<String, Object> p);

    @Update("""
            UPDATE extension_request SET status = #{status}, approver_user_id = #{approverId},
                decision_note = #{note}, decided_at = UTC_TIMESTAMP(3), updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{id} AND workspace_id = #{ws} AND status = 'PENDING'
            """)
    int decide(@Param("id") Long id, @Param("ws") Long ws, @Param("status") String status,
               @Param("approverId") Long approverId, @Param("note") String note);

    @Select("SELECT COUNT(*) FROM extension_request WHERE item_id = #{itemId} AND status = 'PENDING'")
    long pendingCount(@Param("itemId") Long itemId);

    @Select("""
            SELECT e.*, i.item_no, i.title AS item_title, ru.display_name AS requester_name
            FROM extension_request e
            JOIN due_item i ON i.id = e.item_id
            LEFT JOIN app_user ru ON ru.id = e.requester_user_id
            WHERE e.item_id = #{itemId} AND e.workspace_id = #{ws}
            ORDER BY e.id DESC LIMIT 20
            """)
    List<Map<String, Object>> byItem(@Param("itemId") Long itemId, @Param("ws") Long ws);
}
