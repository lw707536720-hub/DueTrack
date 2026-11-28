package com.duetrack.web.business;

import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDateTime;
import java.util.Map;

/** One-time password reset tokens (see V11 migration). */
@Mapper
public interface PasswordResetMapper {

    /** Drops still unused tokens of the same account so only the newest link works. */
    @Delete("DELETE FROM password_reset_token WHERE user_id = #{userId} AND used_at IS NULL")
    int deleteUnused(@Param("userId") Long userId);

    @Insert("""
            INSERT INTO password_reset_token (user_id, token_hash, expires_at, created_by, created_at)
            VALUES (#{userId}, #{hash}, #{expiresAt}, #{createdBy}, UTC_TIMESTAMP(3))
            """)
    int insert(@Param("userId") Long userId, @Param("hash") String hash,
               @Param("expiresAt") LocalDateTime expiresAt, @Param("createdBy") Long createdBy);

    @Select("SELECT * FROM password_reset_token WHERE token_hash = #{hash} LIMIT 1")
    Map<String, Object> byHash(@Param("hash") String hash);

    @Update("UPDATE password_reset_token SET used_at = UTC_TIMESTAMP(3) WHERE id = #{id} AND used_at IS NULL")
    int consume(@Param("id") Long id);

    /** Invalidates every outstanding link of an account after a successful login or reset. */
    @Update("UPDATE password_reset_token SET used_at = UTC_TIMESTAMP(3) WHERE user_id = #{userId} AND used_at IS NULL")
    int consumeAll(@Param("userId") Long userId);
}
