package com.whiteboard.config;

import com.whiteboard.pubsub.BoardEventListener;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.data.redis.listener.adapter.MessageListenerAdapter;

/**
 * Redis configuration for WebSocket Pub/Sub fan-out (Sprint 3).
 *
 * <p>Every STOMP {@code SEND} to {@code /app/board/{boardId}} is published to a
 * single Redis channel ({@code whiteboard:board:events}). All server
 * instances subscribe to that channel; when a message arrives each instance
 * re-broadcasts it to its local STOMP broker topic
 * ({@code /topic/board/{boardId}}). This decouples the publisher from the
 * subscribers and lets multiple backend instances share the broadcast load —
 * a horizontally scalable real-time fan-out.</p>
 *
 * <p>If Redis is unavailable the application still boots: the
 * {@link RedisMessageListenerContainer} simply won't deliver messages, and
 * the publisher degrades to local-only broadcasting (see
 * {@link com.whiteboard.pubsub.BoardEventPublisher}).</p>
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
public class RedisConfig {

    @Value("${app.pubsub.channel:whiteboard:board:events}")
    private String channelName;

    /**
     * String-focused Redis template used to publish JSON event payloads.
     */
    @Bean
    public StringRedisTemplate stringRedisTemplate(RedisConnectionFactory cf) {
        return new StringRedisTemplate(cf);
    }

    /**
     * The Redis channel every server instance subscribes to.
     */
    @Bean
    public ChannelTopic boardEventTopic() {
        return new ChannelTopic(channelName);
    }

    /**
     * Subscription container. Spring wires {@link BoardEventListener#onMessage}
     * (via the {@link MessageListenerAdapter}) to inbound Redis messages.
     *
     * <p>Wrapping the listener registration in a try/catch guard is
     * unnecessary — if Redis is down the container starts lazily and simply
     * never receives messages; it does not block context startup.</p>
     */
    @Bean
    public RedisMessageListenerContainer redisMessageListenerContainer(
            RedisConnectionFactory connectionFactory,
            BoardEventListener listener,
            ChannelTopic topic) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(listener, topic);
        log.info("Subscribed to Redis Pub/Sub channel '{}' for board events", channelName);
        return container;
    }
}
