package com.whiteboard.pubsub;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/**
 * Receives board sync events from the shared Redis Pub/Sub channel and
 * re-broadcasts each one to the local STOMP broker topic so that every
 * WebSocket client connected to <em>this</em> server instance receives the
 * update.
 *
 * <p>This is the subscriber half of the fan-out bridge. Together with
 * {@link BoardEventPublisher} it guarantees that a delta produced on any
 * server instance reaches every connected client on every instance.</p>
 *
 * <p>The payload is assumed to be the JSON of {@code BoardSyncMessage}. The
 * {@code boardId} field is read off the JSON tree so the destination topic
 * can be computed as {@code /topic/board/{boardId}} without deserialising the
 * whole object (forward-compatible with extra fields).</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class BoardEventListener implements MessageListener {

    private static final String TOPIC_PREFIX = "/topic/board/";

    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            String body = new String(message.getBody());
            JsonNode root = objectMapper.readTree(body);
            JsonNode boardIdNode = root.get("boardId");
            if (boardIdNode == null || boardIdNode.isNull()) {
                log.warn("Received board event without boardId — ignoring");
                return;
            }
            String destination = TOPIC_PREFIX + boardIdNode.asText();
            // Forward the raw JSON straight to the broker — the payload shape
            // is owned by the frontend and need not be understood by the server.
            messagingTemplate.convertAndSend(destination, body);
            log.debug("Re-broadcast board event to STOMP destination '{}'", destination);
        } catch (Exception ex) {
            log.warn("Failed to process Redis board event: {}", ex.getMessage());
        }
    }
}
