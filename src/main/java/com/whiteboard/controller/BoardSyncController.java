package com.whiteboard.controller;

import com.whiteboard.dto.BoardSyncMessage;
import com.whiteboard.pubsub.BoardEventPublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

/**
 * STOMP message controller that receives real-time board deltas from
 * connected clients and fans them out to every other collaborator.
 *
 * <h3>Flow</h3>
 * <pre>
 *   Client A (browser)
 *      │  SEND /app/board/{boardId}   (BoardSyncMessage JSON)
 *      ▼
 *   BoardSyncController.handleBoardEvent()   ← @MessageMapping
 *      │  publish to Redis channel
 *      ▼
 *   BoardEventListener (every server instance)
 *      │  convertAndSend /topic/board/{boardId}
 *      ▼
 *   Clients B, C, … (and A's echo is filtered by nonce)
 * </pre>
 *
 * <p>The controller deliberately does <strong>not</strong> persist the canvas
 * to MongoDB on every delta — that would hammer the database during a drag.
 * Persistence remains on the existing REST "Save" button; the WebSocket
 * channel is purely for live presence/synchronisation.</p>
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class BoardSyncController {

    private final BoardEventPublisher publisher;

    /**
     * Receive a board sync delta and republish it to Redis.
     *
     * <p>The {@code boardId} from the destination is stamped onto the message
     * (defence in depth) before publication so the listener can always route
     * the broadcast even if the client omitted the field.</p>
     *
     * @param boardId the board id extracted from the destination
     * @param message the delta payload
     */
    @MessageMapping("/board/{boardId}")
    public void handleBoardEvent(@DestinationVariable String boardId,
                                 @Payload BoardSyncMessage message) {
        if (message == null) {
            return;
        }
        message.setBoardId(boardId);
        log.debug("Relaying board event: board={}, action={}, object={}, sender={}",
                boardId, message.getAction(), message.getObjectId(),
                message.getSenderId());
        publisher.publishObject(message);
    }
}
