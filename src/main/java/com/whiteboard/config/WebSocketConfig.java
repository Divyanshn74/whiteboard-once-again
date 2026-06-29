package com.whiteboard.config;

import com.whiteboard.security.JwtChannelInterceptor;
import com.whiteboard.security.JwtHandshakeInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.server.support.DefaultHandshakeHandler;

import java.security.Principal;
import java.util.Map;

/**
 * STOMP-over-WebSocket configuration (Sprint 3 — Real-Time Multiplayer).
 *
 * <h3>Topology</h3>
 * <ul>
 *   <li><b>Endpoint</b> — {@code /ws}. Browsers connect here (with SockJS
 *       fallback). A {@link JwtHandshakeInterceptor} reads the JWT from the
 *       {@code token} query param (or {@code Authorization} header) and
 *       promotes it to a session attribute + {@link Principal} so that later
 *       STOMP frames carry the user identity.</li>
 *   <li><b>Broker</b> — simple in-memory broker with the
 *       {@code /topic} prefix. Clients subscribe to
 *       {@code /topic/board/{boardId}} to receive live canvas deltas.</li>
 *   <li><b>App prefix</b> — {@code /app}. Messages sent to
 *       {@code /app/board/{boardId}} are routed to
 *       {@link com.whiteboard.controller.BoardSyncController} which republishes
 *       them to the board topic via Redis Pub/Sub.</li>
 * </ul>
 *
 * <p>JWTs are validated twice: once during the HTTP handshake and once on
 * every inbound CONNECT/SEND frame via {@link JwtChannelInterceptor}.</p>
 */
@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtHandshakeInterceptor jwtHandshakeInterceptor;
    private final JwtChannelInterceptor jwtChannelInterceptor;

    @Value("${app.websocket.endpoint:/ws}")
    private String endpoint;

    @Value("${app.websocket.topic-prefix:/topic}")
    private String topicPrefix;

    @Value("${app.websocket.app-prefix:/app}")
    private String appPrefix;

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Enable a simple in-memory STOMP broker. Broadcast destinations use
        // the /topic prefix; /queue is reserved for user-specific messages.
        registry.enableSimpleBroker(topicPrefix, "/queue");
        registry.setUserDestinationPrefix("/user");
        // Messages whose destination starts with the app prefix are routed to
        // @MessageMapping methods instead of being brokered directly.
        registry.setApplicationDestinationPrefixes(appPrefix);
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint(endpoint)
                // Extract the JWT during the HTTP upgrade so the WebSocket
                // session is authenticated from frame zero.
                .addInterceptors(jwtHandshakeInterceptor)
                // Attach a Principal derived from the handshake attributes so
                // that @MessageMapping methods (and SimpMessageSendingOperations)
                // can address the user.
                .setHandshakeHandler(new DefaultHandshakeHandler() {
                    @Override
                    protected Principal determineUser(
                            org.springframework.http.server.ServerHttpRequest request,
                            org.springframework.web.socket.WebSocketHandler wsHandler,
                            Map<String, Object> attributes) {
                        final String name = (String) attributes.get("username");
                        if (name == null) {
                            return null;
                        }
                        return () -> name;
                    }
                })
                // SockJS fallback so browsers without native WebSocket still
                // work (the @stomp/stompjs client uses native WS by default).
                .setAllowedOriginPatterns("*")
                .withSockJS();
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        // Validate the JWT on every inbound STOMP frame (CONNECT + SEND).
        registration.interceptors(jwtChannelInterceptor);
    }
}
