package com.whiteboard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Response body returned by the board CRUD endpoints. The hashed password of
 * the owner is never included.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BoardResponse {

    private String id;
    private String ownerId;
    private String title;
    private String canvasState;
    private Instant createdAt;
    private Instant updatedAt;
}
