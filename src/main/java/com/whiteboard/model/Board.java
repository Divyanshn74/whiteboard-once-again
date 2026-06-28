package com.whiteboard.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/**
 * MongoDB document representing a single whiteboard.
 *
 * <p>{@code canvasState} holds the serialised drawing/canvas payload (e.g. a
 * JSON string produced by the front-end canvas library). It defaults to an
 * empty JSON object so that a freshly created board is ready to be drawn
 * on.</p>
 */
@Document(collection = "boards")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Board {

    @Id
    private String id;

    /** ID of the {@link User} that owns this board. */
    private String ownerId;

    private String title;

    /**
     * Serialised canvas state. Defaults to {@code "{}"} (empty board).
     */
    @Builder.Default
    private String canvasState = "{}";

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;
}
