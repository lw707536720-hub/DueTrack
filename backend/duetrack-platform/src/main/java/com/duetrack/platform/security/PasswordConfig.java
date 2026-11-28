package com.duetrack.platform.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;

import java.util.Map;

/**
 * Password hashing configuration.
 *
 * <p>Argon2id is the default encoder (OWASP recommendation) and requires BouncyCastle on the
 * classpath. DelegatingPasswordEncoder keeps the {@code {id}} prefix so the algorithm can be
 * upgraded later without invalidating existing hashes; bcrypt is kept only for compatibility.
 * Memory and iteration parameters must be tuned on the target host before production use.
 */
@Configuration
public class PasswordConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        String defaultEncoderId = "argon2";
        Map<String, PasswordEncoder> encoders = Map.of(
                defaultEncoderId, new Argon2PasswordEncoder(16, 32, 1, 19456, 2),
                "bcrypt", new BCryptPasswordEncoder());
        return new DelegatingPasswordEncoder(defaultEncoderId, encoders);
    }
}
