package com.duetrack.auth.infrastructure;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates the first administrator exactly once, when the account table is empty.
 *
 * <p>The password is hashed with the configured encoder (Argon2id by default); the default
 * development password must be changed immediately after the first login. When the workspace
 * seed (V7) is missing the bootstrap is skipped instead of failing the whole application.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final AppUserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;

    public AdminBootstrap(AppUserMapper userMapper,
                          PasswordEncoder passwordEncoder,
                          @Value("${app.bootstrap.admin-email}") String adminEmail,
                          @Value("${app.bootstrap.admin-password}") String adminPassword) {
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userMapper.countUsers() > 0) {
            return;
        }
        Long workspaceId = userMapper.firstWorkspaceId();
        Long roleId = workspaceId == null ? null : userMapper.adminRoleId(workspaceId);
        if (workspaceId == null || roleId == null) {
            log.warn("Skip admin bootstrap: workspace or WORKSPACE_ADMIN role missing; run V7 seed first");
            return;
        }
        userMapper.insertUser(adminEmail, "Workspace Admin", passwordEncoder.encode(adminPassword));
        long userId = userMapper.lastInsertId();
        userMapper.insertMember(workspaceId, userId, roleId);
        log.warn("Bootstrap administrator created: {} (change the default password immediately)", adminEmail);
    }
}
