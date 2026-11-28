package com.duetrack.auth.api;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/** Login credentials. The password is never logged or echoed back. */
public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password) {
}
