package com.duetrack.web.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** OpenAPI 3 contract source. Swagger UI is disabled outside the dev profile. */
@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI dueTrackOpenApi() {
        return new OpenAPI().info(new Info()
                .title("DueTrack API")
                .version("v1")
                .description("Expiry and obligation tracker. All timestamps are UTC."));
    }
}
