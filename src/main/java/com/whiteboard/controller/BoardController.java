package com.whiteboard.controller;

import com.whiteboard.dto.BoardRequest;
import com.whiteboard.dto.BoardResponse;
import com.whiteboard.service.BoardService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller for whiteboard CRUD operations.
 *
 * <p>All endpoints require a valid JWT (see
 * {@link com.whiteboard.config.SecurityConfig}). The owner of each board is
 * derived from the authenticated principal, so callers never pass an
 * {@code ownerId} in the request body.</p>
 *
 * <h3>Endpoints</h3>
 * <ul>
 *   <li>{@code POST   /api/boards}        — create an empty board</li>
 *   <li>{@code GET    /api/boards/{id}    — fetch a board</li>
 *   <li>{@code GET    /api/boards}        — list the caller's boards</li>
 *   <li>{@code PUT    /api/boards/{id}    — update canvas state / title</li>
 *   <li>{@code DELETE /api/boards/{id}    — delete a board</li>
 * </ul>
 */
@Slf4j
@RestController
@RequestMapping("/api/boards")
@RequiredArgsConstructor
public class BoardController {

    private final BoardService boardService;

    /**
     * Create a new, empty board for the authenticated user.
     */
    @PostMapping
    public ResponseEntity<BoardResponse> createBoard(
            @Valid @RequestBody BoardRequest request) {
        BoardResponse response = boardService.createBoard(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * Retrieve a single board by id.
     *
     * <p>Sprint 3 — any authenticated user may open a board (collaboration).
     * The owner-restriction now only applies to update / delete.</p>
     */
    @GetMapping("/{id}")
    public ResponseEntity<BoardResponse> getBoard(@PathVariable String id) {
        return ResponseEntity.ok(boardService.getBoard(id));
    }

    /**
     * List all boards owned by the authenticated user.
     */
    @GetMapping
    public ResponseEntity<List<BoardResponse>> getMyBoards() {
        return ResponseEntity.ok(boardService.getMyBoards());
    }

    /**
     * Update the canvas state (and optionally the title) of a board.
     */
    @PutMapping("/{id}")
    public ResponseEntity<BoardResponse> updateBoard(
            @PathVariable String id,
            @Valid @RequestBody BoardRequest request) {
        return ResponseEntity.ok(boardService.updateBoard(id, request));
    }

    /**
     * Delete a board.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBoard(@PathVariable String id) {
        boardService.deleteBoard(id);
        return ResponseEntity.noContent().build();
    }
}
