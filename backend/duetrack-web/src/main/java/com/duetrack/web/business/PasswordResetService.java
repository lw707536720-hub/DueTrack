package com.duetrack.web.business;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;

/**
 * One-time reset/invite links without a mail dependency.
 *
 * <p>Only the SHA-256 hash is stored, links expire after 60 minutes, redeeming one invalidates the
 * rest for that account, and an account created by invitation becomes active on first use.
 */
@Service
public class PasswordResetService {

    private static final int MIN_PASSWORD_LENGTH = 12;
    private static final int TTL_MINUTES = 60;
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PasswordResetMapper tokens;
    private final CoreMapper core;
    private final PasswordEncoder encoder;
    private final AuditWriter audit;

    public PasswordResetService(PasswordResetMapper tokens, CoreMapper core,
                                PasswordEncoder encoder, AuditWriter audit) {
        this.tokens = tokens;
        this.core = core;
        this.encoder = encoder;
        this.audit = audit;
    }

    /** Issues a token; the raw value is returned once and never persisted. */
    @Transactional
    public Map<String, Object> issue(Long userId, Actor.Info actor, String auditAction) {
        if (userId == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "id"), null);
        }
        String raw = newToken();
        LocalDateTime expiresAt = LocalDateTime.now(ZoneOffset.UTC).plusMinutes(TTL_MINUTES);
        tokens.deleteUnused(userId);
        tokens.insert(userId, sha256(raw), expiresAt, actor == null ? null : actor.userId());
        if (actor != null) {
            audit.record(actor, auditAction, "USER", String.valueOf(userId), null, null);
        }
        Map<String, Object> result = new HashMap<>();
        result.put("token", raw);
        result.put("expiresAt", expiresAt.format(STAMP));
        return result;
    }

    /** Redeems a token: rotates the password, clears lockout and activates a pending membership. */
    @Transactional
    public void reset(String raw, String password) {
        String token = raw == null ? "" : raw.trim();
        if (token.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "token"), null);
        }
        if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "password"), null);
        }
        Map<String, Object> row = tokens.byHash(sha256(token));
        if (row == null || row.isEmpty() || row.get("used_at") != null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "token"), null);
        }
        LocalDateTime expiresAt = asLocalDateTime(row.get("expires_at"));
        if (expiresAt == null || expiresAt.isBefore(LocalDateTime.now(ZoneOffset.UTC))) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "token"), null);
        }
        Long userId = row.get("user_id") instanceof Number number ? number.longValue() : null;
        Long tokenId = row.get("id") instanceof Number number ? number.longValue() : null;
        if (userId == null || tokenId == null || tokens.consume(tokenId) == 0) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "token"), null);
        }
        Map<String, Object> update = new HashMap<>();
        update.put("id", userId);
        update.put("passwordHash", encoder.encode(password));
        // Proving control of the link also clears a lockout and activates an invited account.
        update.put("unlock", true);
        update.put("status", "ACTIVE");
        core.updateUser(update);
        core.activateMembership(userId);
        tokens.consumeAll(userId);
    }

    private static String newToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(
                    raw.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (Exception failure) {
            throw new IllegalStateException("SHA-256 unavailable", failure);
        }
    }

    private static LocalDateTime asLocalDateTime(Object value) {
        if (value instanceof LocalDateTime stamp) {
            return stamp;
        }
        if (value instanceof java.sql.Timestamp stamp) {
            return stamp.toLocalDateTime();
        }
        if (value instanceof String text) {
            try {
                return LocalDateTime.parse(text.replace('T', ' ').substring(0, 19), STAMP);
            } catch (RuntimeException ignored) {
                return null;
            }
        }
        return null;
    }
}
