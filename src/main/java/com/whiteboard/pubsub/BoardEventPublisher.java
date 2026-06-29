package com.whiteboard.pubsub;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Publishes a board sync event to the shared Redis Pub/Sub channel.
 *
 * <p>By publishing to Redis (rather than directly to the local STOMP broker)
 * every server instance that serves the same board receives the update and
 * fans it out to its own connected WebSocket clients — this is what makes the
 * broadcast seamless across a horizontally scaled backend.</p>
 *
 * <p>If Redis is unreachable the publish fails quietly (logged at WARN) so a
 * Redis outage never tears down an active drawing session; the local client
 * that produced the change has already applied it locally.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class BoardEventPublisher {

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    @Value("${app.pubsub.channel:whiteboard:board:events}")
    private String channel;

    /**
     * @param payload the already-serialised JSON delta to broadcast
     */
    public void publish(String payload) {
        try {
            redisTemplate.convertAndSend(channel, payload);
            log.debug("Published board event to Redis channel '{}'", channel);
        } catch (Exception ex) {
            log.warn("Failed to publish board event to Redis (continuing): {}",
                    ex.getMessage());
        }
    }

    /**
     * Convenience overload that serialises the given object to JSON first.
     */
    public void publishObject(Object event) {
        try {
            publish(objectMapper.writeValueAsString(event));
        } catch (JsonProcessingException ex) {
            log.warn("Could not serialise board event for Redis publish: {}",
                    ex.getMessage());
        }
    }
}
