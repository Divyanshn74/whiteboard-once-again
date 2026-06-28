package com.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Request body for creating a board and updating a board's canvas state.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BoardRequest {

    @NotBlank(message = "title must not be blank")
    @Size(max = 120, message = "title must be at most 120 characters")
    private String title;

    /**
     * Optional when creating a board (defaults to {@code "{}"} on the
     * server). Required when updating the canvas state.
     */
    private String canvasState;
}
