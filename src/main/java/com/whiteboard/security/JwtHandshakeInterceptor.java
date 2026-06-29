package com.whiteboard.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.Map;

/**
 * Handshake interceptor that authenticates the WebSocket upgrade request with
 * the same JWT used by the REST API.
 *
 * <p>The token is accepted in either of two locations (checked in order):</p>
 * <ol>
 *   <li>{@code Authorization: Bearer <token>} header — used by
 *       {@code @stomp/stompjs} when {@code connectHeaders} are set.</li>
 *   <li>{@code ?token=<token>} query parameter — used by SockJS which cannot
 *       attach custom headers to the HTTP upgrade.</li>
 * </ol>
 *
 * <p>If the token is valid the username is stored as a handshake attribute
 * under {@code "username"} (later promoted to a {@link java.security.Principal}
 * by {@link com.whiteboard.config.WebSocketConfig}). If the token is missing or
 * invalid the handshake is <strong>rejected</strong> so unauthenticated clients
 * can never open a board socket.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtHandshakeInterceptor implements HandshakeInterceptor {

    public static final String USERNAME_ATTR = "username";

    private final JwtTokenProvider jwtTokenProvider;

    @Override
    public boolean beforeHandshake(@NonNull ServerHttpRequest request,
                                   @NonNull ServerHttpResponse response,
                                   @NonNull WebSocketHandler wsHandler,
                                   @NonNull Map<String, Object> attributes) {
        String token = extractToken(request);
        if (!StringUtils.hasText(token)) {
            log.warn("WebSocket handshake rejected: no JWT present");
            return false;
        }
        if (!jwtTokenProvider.validateToken(token)) {
            log.warn("WebSocket handshake rejected: invalid JWT");
            return false;
        }
        String username = jwtTokenProvider.getUsernameFromToken(token);
        attributes.put(USERNAME_ATTR, username);
        log.debug("WebSocket handshake authenticated for user '{}'", username);
        return true;
    }

    @Override
    public void afterHandshake(@NonNull ServerHttpRequest request,
                               @NonNull ServerHttpResponse response,
                               @NonNull WebSocketHandler wsHandler,
                               Exception exception) {
        // no-op
    }

    private String extractToken(ServerHttpRequest request) {
        // 1. Authorization header
        String bearer = request.getHeaders().getFirst("Authorization");
        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            return bearer.substring(7);
        }
        // 2. ?token= query parameter (required for SockJS)
        if (request instanceof ServletServerHttpRequest servletRequest) {
            String queryToken = servletRequest.getServletRequest().getParameter("token");
            if (StringUtils.hasText(queryToken)) {
                return queryToken;
            }
        }
        return null;
    }
}
