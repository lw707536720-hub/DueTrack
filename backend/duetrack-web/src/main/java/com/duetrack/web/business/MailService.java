package com.duetrack.web.business;

import com.duetrack.common.error.BusinessException;
import com.duetrack.common.error.ErrorCode;
import jakarta.mail.Authenticator;
import jakarta.mail.Message;
import jakarta.mail.PasswordAuthentication;
import jakarta.mail.Session;
import jakarta.mail.Transport;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;

/**
 * Outbound SMTP delivery plus the editable mail template rendering.
 *
 * <p>The SMTP password is stored as AES-GCM ciphertext; the key is read from the
 * {@code DUETRACK_SECRET_KEY} environment variable and never persisted. Delivery failures never
 * break the calling transaction: they are journaled in {@code mail_log} and only logged locally.
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);
    private static final String SECRET_ENV = "DUETRACK_SECRET_KEY";
    private static final String MASK = "******";
    private static final int GCM_TAG_BITS = 128;
    private static final int IV_BYTES = 12;
    private static final SecureRandom RANDOM = new SecureRandom();

    public static final List<String> EVENTS = List.of(
            "REMINDER", "OVERDUE", "NEW_ASSIGNMENT", "PENDING_REVIEW",
            "EXTENSION_REQUESTED", "EXTENSION_APPROVED", "EXTENSION_REJECTED");
    public static final List<String> LOCALES = List.of("en", "zh-CN");
    public static final List<String> VARIABLES = List.of(
            "itemNo", "title", "owner", "deadline", "risk", "workspace", "link");

    /** Development fallback so a local instance works before the operator sets the env var. */
    private static final String DEV_SECRET = "duetrack-dev-mail-secret";

    private final MailMapper mail;
    private final CoreMapper core;
    private final String configuredSecret;

    public MailService(MailMapper mail, CoreMapper core, Environment environment) {
        this.mail = mail;
        this.core = core;
        String property = environment.getProperty("app.mail.secret");
        this.configuredSecret = property == null || property.isBlank() ? null : property;
        if (this.configuredSecret == null) {
            log.warn("app.mail.secret is not set; falling back to the built-in development key. "
                    + "Set DUETRACK_SECRET_KEY before using a real SMTP account.");
        }
    }

    // ---------------------------------------------------------------- configuration

    public Map<String, Object> configView(Long workspaceId) {
        Map<String, Object> row = mail.config(workspaceId);
        Map<String, Object> view = new LinkedHashMap<>();
        boolean passwordSet = row != null && row.get("password_cipher") != null;
        view.put("enabled", row != null && truthy(row.get("enabled")));
        view.put("host", row == null ? null : row.get("host"));
        view.put("port", row == null ? 587 : row.get("port"));
        view.put("security", row == null ? "STARTTLS" : row.get("security"));
        view.put("username", row == null ? null : row.get("username"));
        view.put("password", passwordSet ? MASK : "");
        view.put("passwordSet", passwordSet);
        view.put("fromAddress", row == null ? null : row.get("from_address"));
        view.put("fromName", row == null ? null : row.get("from_name"));
        view.put("replyTo", row == null ? null : row.get("reply_to"));
        view.put("appBaseUrl", row == null ? null : row.get("app_base_url"));
        view.put("secretKeyPresent", configuredSecret != null);
        view.put("events", EVENTS);
        view.put("locales", LOCALES);
        view.put("variables", VARIABLES);
        return view;
    }

    public Map<String, Object> saveConfig(Long workspaceId, Map<String, Object> body, Long actorId) {
        Map<String, Object> current = mail.config(workspaceId);
        String incoming = text(body.get("password"));
        String cipher = current == null ? null : text(current.get("password_cipher"));
        if (incoming != null && !MASK.equals(incoming)) {
            cipher = encrypt(incoming);
        } else if (incoming != null && MASK.equals(incoming)) {
            cipher = current == null ? null : text(current.get("password_cipher"));
        }
        Map<String, Object> row = new HashMap<>();
        row.put("ws", workspaceId);
        row.put("enabled", truthy(body.get("enabled")) ? 1 : 0);
        row.put("host", text(body.get("host")));
        row.put("port", integer(body.get("port"), 587));
        row.put("security", text(body.get("security")) == null ? "STARTTLS" : text(body.get("security")));
        row.put("username", text(body.get("username")));
        row.put("passwordCipher", cipher);
        row.put("fromAddress", text(body.get("fromAddress")));
        row.put("fromName", text(body.get("fromName")));
        row.put("replyTo", text(body.get("replyTo")));
        row.put("appBaseUrl", trimTrailingSlash(text(body.get("appBaseUrl"))));
        row.put("updatedBy", actorId);
        mail.upsertConfig(row);
        return configView(workspaceId);
    }

    // ---------------------------------------------------------------- templates

    public List<Map<String, Object>> templates(Long workspaceId, String event, String locale) {
        return Rows.list(mail.templates(workspaceId, event, locale));
    }

    public void updateTemplate(Long workspaceId, Long templateId, Map<String, Object> body, Long actorId) {
        String subject = text(body.get("subject"));
        String bodyHtml = text(body.get("bodyHtml"));
        if (subject == null || bodyHtml == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "subject"), null);
        }
        Map<String, Object> row = new HashMap<>();
        row.put("id", templateId);
        row.put("ws", workspaceId);
        row.put("subject", subject);
        row.put("bodyHtml", bodyHtml);
        row.put("enabled", truthy(body.get("enabled")) ? 1 : 0);
        row.put("updatedBy", actorId);
        if (mail.updateTemplate(row) == 0) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "id"), null);
        }
    }

    public List<Map<String, Object>> logs(Map<String, Object> params) {
        return Rows.list(mail.logs(params));
    }

    public Map<String, Object> previewTemplate(Long workspaceId, Long templateId) {
        Map<String, Object> template = findTemplateById(workspaceId, templateId);
        Map<String, String> vars = sampleVars(workspaceId);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("subject", fill(String.valueOf(template.get("subject")), vars, false));
        result.put("bodyHtml", fill(String.valueOf(template.get("body_html")), vars, true));
        return result;
    }

    private Map<String, Object> findTemplateById(Long workspaceId, Long id) {
        for (Map<String, Object> row : mail.templates(workspaceId, null, null)) {
            if (id != null && id.equals(Rows.num(row.get("id")))) {
                return row;
            }
        }
        throw new BusinessException(ErrorCode.VALIDATION_FAILED, Map.of("field", "id"), null);
    }

    // ---------------------------------------------------------------- delivery

    /** Sends one templated message. Returns silently when mail is disabled or the user has no email. */
    public void sendEvent(Long workspaceId, String event, Long userId, Long itemId) {
        try {
            Map<String, Object> config = mail.config(workspaceId);
            if (config == null || config.isEmpty() || !truthy(config.get("enabled"))) {
                return;
            }
            if (userId == null) {
                return;
            }
            Map<String, Object> contact = mail.userContact(userId);
            String recipient = contact == null ? null : text(contact.get("email"));
            if (recipient == null) {
                return;
            }
            String locale = normalizeLocale(text(contact.get("locale")));
            Map<String, Object> template = template(workspaceId, event, locale);
            if (template == null || !truthy(template.get("enabled"))) {
                return;
            }
            Map<String, String> vars = variables(workspaceId, itemId, config);
            Rendered rendered = new Rendered(
                    fill(String.valueOf(template.get("subject")), vars, false),
                    fill(String.valueOf(template.get("body_html")), vars, true));
            deliver(workspaceId, config, recipient, event, locale, rendered, itemId);
        } catch (RuntimeException failure) {
            log.warn("Mail event {} for user {} skipped: {}", event, userId, failure.getMessage());
        }
    }

    /** Sends a one-off message from the settings page and reports the real SMTP error to the UI. */
    public Map<String, Object> test(Long workspaceId, String recipient) {
        Map<String, Object> result = new LinkedHashMap<>();
        Map<String, Object> config = mail.config(workspaceId);
        if (config == null || config.isEmpty() || text(config.get("host")) == null) {
            result.put("ok", false);
            result.put("errorCode", ErrorCode.MAIL_NOT_CONFIGURED.code());
            result.put("error", "SMTP host is not configured");
            return result;
        }
        String to = recipient == null || recipient.isBlank()
                ? text(config.get("from_address")) : recipient.trim();
        if (to == null) {
            result.put("ok", false);
            result.put("errorCode", ErrorCode.VALIDATION_FAILED.code());
            result.put("error", "Recipient is required");
            return result;
        }
        Map<String, String> vars = sampleVars(workspaceId);
        Rendered probe = new Rendered(
                "DueTrack SMTP test",
                "<p>This is a test message sent from the DueTrack mail settings.</p>"
                        + "<p>Workspace: " + escape(vars.get("workspace")) + "</p>");
        try {
            deliver(workspaceId, config, to, "TEST", normalizeLocale(null), probe, null);
            result.put("ok", true);
            result.put("recipient", to);
            return result;
        } catch (RuntimeException failure) {
            result.put("ok", false);
            result.put("errorCode", ErrorCode.MAIL_SEND_FAILED.code());
            result.put("error", rootMessage(failure));
            return result;
        }
    }

    private void deliver(Long workspaceId, Map<String, Object> config, String recipient, String event,
                         String locale, Rendered rendered, Long itemId) {
        String error = null;
        try {
            Session session = session(config);
            MimeMessage message = new MimeMessage(session);
            String from = text(config.get("from_address"));
            if (from == null) {
                throw new IllegalStateException("Sender address is not configured");
            }
            String fromName = text(config.get("from_name"));
            message.setFrom(fromName == null ? new InternetAddress(from)
                    : new InternetAddress(from, fromName, StandardCharsets.UTF_8.name()));
            message.setRecipients(Message.RecipientType.TO, InternetAddress.parse(recipient, false));
            String replyTo = text(config.get("reply_to"));
            if (replyTo != null) {
                message.setReplyTo(InternetAddress.parse(replyTo, false));
            }
            message.setSubject(rendered.subject(), StandardCharsets.UTF_8.name());
            message.setContent(rendered.bodyHtml(), "text/html; charset=UTF-8");
            Transport.send(message);
        } catch (Exception failure) {
            error = rootMessage(failure);
            throw new BusinessException(ErrorCode.MAIL_SEND_FAILED, Map.of("to", recipient), failure);
        } finally {
            Map<String, Object> row = new HashMap<>();
            row.put("ws", workspaceId);
            row.put("event", event);
            row.put("locale", locale);
            row.put("recipient", recipient);
            row.put("subject", rendered.subject());
            row.put("result", error == null ? "SENT" : "FAILED");
            row.put("errorMsg", error == null ? null : truncate(error, 900));
            row.put("itemId", itemId);
            mail.insertLog(row);
        }
    }

    private Session session(Map<String, Object> config) {
        Properties props = new Properties();
        String host = text(config.get("host"));
        if (host == null) {
            throw new IllegalStateException("SMTP host is not configured");
        }
        String security = text(config.get("security"));
        boolean ssl = "SSL".equalsIgnoreCase(security);
        boolean starttls = "STARTTLS".equalsIgnoreCase(security);
        String username = text(config.get("username"));
        String password = decrypt(text(config.get("password_cipher")));
        props.put("mail.smtp.host", host);
        props.put("mail.smtp.port", String.valueOf(integer(config.get("port"), 587)));
        props.put("mail.smtp.auth", username == null ? "false" : "true");
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "15000");
        props.put("mail.smtp.writetimeout", "15000");
        if (ssl) {
            props.put("mail.smtp.ssl.enable", "true");
        }
        if (starttls) {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
        }
        return Session.getInstance(props, new Authenticator() {
            @Override
            protected PasswordAuthentication getPasswordAuthentication() {
                return username == null ? null : new PasswordAuthentication(username, password);
            }
        });
    }

    private Map<String, Object> template(Long workspaceId, String event, String locale) {
        Map<String, Object> row = mail.template(workspaceId, event, locale);
        if (row == null || row.isEmpty()) {
            row = mail.template(workspaceId, event, "en");
        }
        if (row != null && !row.isEmpty()) {
            return row;
        }
        // Never drop a message silently when a workspace has no stored template yet.
        Map<String, Object> fallback = new HashMap<>();
        fallback.put("subject", "[DueTrack] {itemNo} " + event.toLowerCase(Locale.ROOT).replace('_', ' '));
        fallback.put("body_html", "<p><strong>{title}</strong> ({itemNo})</p>"
                + "<p>Deadline: {deadline}<br/>Owner: {owner}<br/>Workspace: {workspace}</p>"
                + "<p><a href=\"{link}\">Open in DueTrack</a></p>");
        fallback.put("enabled", 1);
        return fallback;
    }

    // ---------------------------------------------------------------- rendering

    private Map<String, String> variables(Long workspaceId, Long itemId, Map<String, Object> config) {
        Map<String, String> vars = new LinkedHashMap<>();
        Map<String, Object> workspace = core.workspace(workspaceId);
        vars.put("workspace", workspace == null ? "" : String.valueOf(workspace.getOrDefault("name", "")));
        String baseUrl = text(config.get("app_base_url"));
        vars.put("itemNo", "");
        vars.put("title", "");
        vars.put("owner", "");
        vars.put("deadline", "");
        vars.put("risk", "");
        vars.put("link", baseUrl == null ? "" : baseUrl + "/items/" + (itemId == null ? "" : itemId));
        if (itemId == null) {
            return vars;
        }
        Map<String, Object> item = core.findItem(Map.of("id", itemId, "ws", workspaceId));
        if (item == null || item.isEmpty()) {
            return vars;
        }
        vars.put("itemNo", nullSafe(item.get("item_no")));
        vars.put("title", nullSafe(item.get("title")));
        vars.put("owner", nullSafe(item.get("owner_name")));
        LocalDate deadline = itemDate(item.get("action_deadline"));
        if (deadline == null) {
            deadline = itemDate(item.get("expiry_date"));
        }
        vars.put("deadline", deadline == null ? "" : deadline.toString());
        vars.put("risk", riskOf(deadline, zone(workspaceId)));
        return vars;
    }

    private Map<String, String> sampleVars(Long workspaceId) {
        Map<String, String> vars = new LinkedHashMap<>();
        Map<String, Object> workspace = core.workspace(workspaceId);
        vars.put("workspace", workspace == null ? "DueTrack" : String.valueOf(workspace.getOrDefault("name", "DueTrack")));
        vars.put("itemNo", "DUE-2026-0001");
        vars.put("title", "Example compliance certificate");
        vars.put("owner", "Alex Chen");
        vars.put("deadline", LocalDate.now().plusDays(7).toString());
        vars.put("risk", "DUE_SOON");
        vars.put("link", "https://duetrack.example.com/items/1");
        return vars;
    }

    private String fill(String template, Map<String, String> vars, boolean escapeValues) {
        if (template == null) {
            return "";
        }
        String result = template;
        for (Map.Entry<String, String> entry : vars.entrySet()) {
            String value = entry.getValue() == null ? "" : entry.getValue();
            if (escapeValues && !"link".equals(entry.getKey())) {
                value = escape(value);
            }
            result = result.replace("{" + entry.getKey() + "}", value);
        }
        return result;
    }

    private static String escape(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    private String riskOf(LocalDate deadline, ZoneId zone) {
        if (deadline == null) {
            return "NO_DEADLINE";
        }
        long days = ChronoUnit.DAYS.between(LocalDate.now(zone), deadline);
        if (days < 0) {
            return "OVERDUE";
        }
        return days <= 7 ? "DUE_SOON" : "NORMAL";
    }

    // ---------------------------------------------------------------- helpers

    private String encrypt(String value) {
        SecretKeySpec key = secretKey();
        if (key == null) {
            throw new BusinessException(ErrorCode.MAIL_SECRET_MISSING, Map.of("env", SECRET_ENV), null);
        }
        try {
            byte[] iv = new byte[IV_BYTES];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            byte[] payload = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, payload, 0, iv.length);
            System.arraycopy(encrypted, 0, payload, iv.length, encrypted.length);
            return Base64.getEncoder().encodeToString(payload);
        } catch (Exception failure) {
            throw new BusinessException(ErrorCode.MAIL_SECRET_MISSING, Map.of("env", SECRET_ENV), failure);
        }
    }

    private String decrypt(String payload) {
        if (payload == null || payload.isBlank()) {
            return null;
        }
        SecretKeySpec key = secretKey();
        if (key == null) {
            throw new BusinessException(ErrorCode.MAIL_SECRET_MISSING, Map.of("env", SECRET_ENV), null);
        }
        try {
            byte[] raw = Base64.getDecoder().decode(payload);
            byte[] iv = Arrays.copyOfRange(raw, 0, IV_BYTES);
            byte[] encrypted = Arrays.copyOfRange(raw, IV_BYTES, raw.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception failure) {
            throw new BusinessException(ErrorCode.MAIL_SECRET_MISSING, Map.of("env", SECRET_ENV), failure);
        }
    }

    private SecretKeySpec secretKey() {
        String raw = configuredSecret == null ? DEV_SECRET : configuredSecret;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return new SecretKeySpec(digest.digest(raw.getBytes(StandardCharsets.UTF_8)), "AES");
        } catch (Exception failure) {
            return null;
        }
    }

    private ZoneId zone(Long workspaceId) {
        Map<String, Object> workspace = core.workspace(workspaceId);
        String value = workspace == null ? null : text(workspace.get("timezone"));
        try {
            return value == null ? ZoneOffset.UTC : ZoneId.of(value);
        } catch (RuntimeException ignored) {
            return ZoneOffset.UTC;
        }
    }

    private static LocalDate itemDate(Object value) {
        String text = nullSafe(value);
        if (text.length() < 10) {
            return null;
        }
        try {
            return LocalDate.parse(text.substring(0, 10));
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private static String normalizeLocale(String locale) {
        return locale != null && locale.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
    }

    private static String rootMessage(Throwable failure) {
        Throwable current = failure;
        while (current.getCause() != null) {
            current = current.getCause();
        }
        String message = current.getMessage();
        return message == null ? current.getClass().getSimpleName() : message;
    }

    private static String truncate(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }

    private static String nullSafe(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private static String text(Object value) {
        if (value == null) {
            return null;
        }
        String result = String.valueOf(value).trim();
        return result.isEmpty() ? null : result;
    }

    private static boolean truthy(Object value) {
        if (value instanceof Boolean bool) {
            return bool;
        }
        if (value instanceof Number number) {
            return number.intValue() != 0;
        }
        String text = value == null ? null : String.valueOf(value);
        return text != null && ("true".equalsIgnoreCase(text) || "1".equals(text));
    }

    private static int integer(Object value, int fallback) {
        if (value instanceof Number number) {
            return number.intValue();
        }
        try {
            return Integer.parseInt(String.valueOf(value).trim());
        } catch (RuntimeException ignored) {
            return fallback;
        }
    }

    private static String trimTrailingSlash(String value) {
        if (value == null) {
            return null;
        }
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    private record Rendered(String subject, String bodyHtml) {
    }
}
