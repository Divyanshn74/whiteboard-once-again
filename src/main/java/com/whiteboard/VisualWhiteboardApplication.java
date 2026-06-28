package com.whiteboard;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/**
 * Main entry point for the Visual Whiteboard REST API.
 *
 * {@link EnableMongoAuditing} activates Spring Data MongoDB's auditing support,
 * which lets document fields annotated with {@code @CreatedDate} be populated
 * automatically on insert.
 */
@SpringBootApplication
@EnableMongoAuditing
public class VisualWhiteboardApplication {

    public static void main(String[] args) {
        SpringApplication.run(VisualWhiteboardApplication.class, args);
    }
}
