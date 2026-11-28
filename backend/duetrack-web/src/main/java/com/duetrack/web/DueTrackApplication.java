package com.duetrack.web;

import org.apache.ibatis.annotations.Mapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Single deployable Spring Boot application. Multi-module means compile-time isolation, not
 * microservices: there is still one process, one MySQL schema and one executable artifact.
 */
@SpringBootApplication(scanBasePackages = "com.duetrack")
@MapperScan(basePackages = "com.duetrack", annotationClass = Mapper.class)
public class DueTrackApplication {

    public static void main(String[] args) {
        SpringApplication.run(DueTrackApplication.class, args);
    }
}
