package com.whiteboard.service;

import com.whiteboard.config.ResourceNotFoundException;
import com.whiteboard.dto.BoardRequest;
import com.whiteboard.dto.BoardResponse;
import com.whiteboard.model.Board;
import com.whiteboard.repository.BoardRepository;
import com.whiteboard.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Service that implements the business logic for board CRUD operations.
 *
 * <p>Every board is owned by the authenticated user that created it.
 * Read/update access is restricted to the owner.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BoardService {

    private final BoardRepository boardRepository;
    private final SecurityUtils securityUtils;

    /**
     * Create a new, empty board for the current user.
     */
    public BoardResponse createBoard(BoardRequest request) {
        String ownerId = securityUtils.getCurrentUserId();

        Board board = Board.builder()
                .ownerId(ownerId)
                .title(request.getTitle())
                .canvasState(request.getCanvasState() != null ? request.getCanvasState() : "{}")
                .build();

        Board saved = boardRepository.save(board);
        log.info("Created board '{}' (id={}) for owner '{}'",
                saved.getTitle(), saved.getId(), ownerId);
        return toResponse(saved);
    }

    /**
     * Fetch a single board by id.
     *
     * <p>Sprint 3 opens boards up for live collaboration: a board can now be
     * read by any authenticated user (so two distinct users can open the same
     * board id and draw together). Write access (update / delete) remains
     * owner-restricted. The frontend obtains the board id to share from the
     * owner and any collaborator pastes it into their dashboard.</p>
     */
    public BoardResponse getBoard(String id) {
        Board board = findBoardOrThrow(id);
        return toResponse(board);
    }

    /**
     * List all boards owned by the current user.
     */
    public List<BoardResponse> getMyBoards() {
        String ownerId = securityUtils.getCurrentUserId();
        return boardRepository.findByOwnerId(ownerId).stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Update the canvas state (and optionally the title) of a board.
     * Restricted to the owner.
     */
    public BoardResponse updateBoard(String id, BoardRequest request) {
        Board board = findBoardOrThrow(id);
        assertOwner(board);

        if (request.getTitle() != null && !request.getTitle().isBlank()) {
            board.setTitle(request.getTitle());
        }
        if (request.getCanvasState() != null) {
            board.setCanvasState(request.getCanvasState());
        }

        Board updated = boardRepository.save(board);
        log.info("Updated board '{}' (id={})", updated.getTitle(), updated.getId());
        return toResponse(updated);
    }

    /**
     * Delete a board. Restricted to the owner.
     */
    public void deleteBoard(String id) {
        Board board = findBoardOrThrow(id);
        assertOwner(board);
        boardRepository.delete(board);
        log.info("Deleted board id={}", id);
    }

    // ---- helpers --------------------------------------------------------

    private Board findBoardOrThrow(String id) {
        return boardRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Board", id));
    }

    /**
     * Ensure the board being accessed belongs to the current user.
     */
    private void assertOwner(Board board) {
        String currentUserId = securityUtils.getCurrentUserId();
        if (!board.getOwnerId().equals(currentUserId)) {
            // Deliberately return 404 rather than 403 to avoid leaking the
            // existence of boards the user does not own.
            throw new ResourceNotFoundException("Board", board.getId());
        }
    }

    private BoardResponse toResponse(Board board) {
        return BoardResponse.builder()
                .id(board.getId())
                .ownerId(board.getOwnerId())
                .title(board.getTitle())
                .canvasState(board.getCanvasState())
                .createdAt(board.getCreatedAt())
                .updatedAt(board.getUpdatedAt())
                .build();
    }
}
