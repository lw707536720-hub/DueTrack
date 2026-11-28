package com.duetrack.web.business;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

/** SQL for the SMTP configuration, editable mail templates and the delivery journal. */
@Mapper
public interface MailMapper {

    @Select("SELECT * FROM mail_config WHERE workspace_id = #{ws}")
    Map<String, Object> config(@Param("ws") Long ws);

    @Insert("""
            INSERT INTO mail_config (workspace_id, enabled, host, port, security, username,
                                     password_cipher, from_address, from_name, reply_to, app_base_url,
                                     updated_by, updated_at)
            VALUES (#{p.ws}, #{p.enabled}, #{p.host}, #{p.port}, #{p.security}, #{p.username},
                    #{p.passwordCipher}, #{p.fromAddress}, #{p.fromName}, #{p.replyTo}, #{p.appBaseUrl},
                    #{p.updatedBy}, UTC_TIMESTAMP(3))
            ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), host = VALUES(host), port = VALUES(port),
                security = VALUES(security), username = VALUES(username),
                password_cipher = VALUES(password_cipher), from_address = VALUES(from_address),
                from_name = VALUES(from_name), reply_to = VALUES(reply_to),
                app_base_url = VALUES(app_base_url), updated_by = VALUES(updated_by),
                updated_at = UTC_TIMESTAMP(3)
            """)
    int upsertConfig(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT * FROM mail_template WHERE workspace_id = #{ws}
            <if test="event != null and event != ''"> AND event = #{event} </if>
            <if test="locale != null and locale != ''"> AND locale = #{locale} </if>
            ORDER BY event, locale
            </script>
            """)
    List<Map<String, Object>> templates(@Param("ws") Long ws, @Param("event") String event,
                                        @Param("locale") String locale);

    @Select("""
            SELECT * FROM mail_template
            WHERE workspace_id = #{ws} AND event = #{event} AND locale = #{locale}
            """)
    Map<String, Object> template(@Param("ws") Long ws, @Param("event") String event,
                                 @Param("locale") String locale);

    @Update("""
            UPDATE mail_template SET subject = #{p.subject}, body_html = #{p.bodyHtml},
                enabled = #{p.enabled}, updated_by = #{p.updatedBy}, updated_at = UTC_TIMESTAMP(3)
            WHERE id = #{p.id} AND workspace_id = #{p.ws}
            """)
    int updateTemplate(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT INTO mail_template (workspace_id, event, locale, subject, body_html, enabled,
                                       updated_by, updated_at)
            VALUES (#{p.ws}, #{p.event}, #{p.locale}, #{p.subject}, #{p.bodyHtml}, 1,
                    #{p.updatedBy}, UTC_TIMESTAMP(3))
            ON DUPLICATE KEY UPDATE subject = VALUES(subject), body_html = VALUES(body_html),
                updated_by = VALUES(updated_by), updated_at = UTC_TIMESTAMP(3)
            """)
    int insertTemplate(@Param("p") Map<String, Object> p);

    @Insert("""
            INSERT INTO mail_log (workspace_id, event, locale, recipient, subject, result, error_msg,
                                  item_id, created_at)
            VALUES (#{p.ws}, #{p.event}, #{p.locale}, #{p.recipient}, #{p.subject}, #{p.result},
                    #{p.errorMsg}, #{p.itemId}, UTC_TIMESTAMP(3))
            """)
    int insertLog(@Param("p") Map<String, Object> p);

    @Select("""
            <script>
            SELECT * FROM mail_log WHERE workspace_id = #{p.ws}
            <if test="p.result != null and p.result != ''"> AND result = #{p.result} </if>
            <if test="p.event != null and p.event != ''"> AND event = #{p.event} </if>
            ORDER BY id DESC LIMIT #{p.limit} OFFSET #{p.offset}
            </script>
            """)
    List<Map<String, Object>> logs(@Param("p") Map<String, Object> p);

    @Select("SELECT email, display_name, locale FROM app_user WHERE id = #{id}")
    Map<String, Object> userContact(@Param("id") Long id);
}
