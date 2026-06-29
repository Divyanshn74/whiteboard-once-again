package com.whiteboard.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.lang.NonNull;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.security.Principal;
import java.util.List;

/**
 * Channel interceptor that authenticates each inbound STOMP frame with the
 * same JWT used by the REST API and the WebSocket handshake.
 *
 * <p>Spring promotes the handshake {@link Principal} into the STOMP session,
 * but a fresh {@code Authorization} header may also be supplied on the
 * CONNECT frame (this is how {@code @stomp/stompjs} passes the token). This
 * interceptor reconciles both sources so that {@code @MessageMapping} methods
 * always see a populated security context.</p>
 *
 * <p>CONNECT frames without a valid token (and no handshake principal) are
 * rejected by throwing — Spring will drop the connection. Subsequent SEND
 * frames inherit the principal from the session, so repeated validation is
 * cheap (it reuses the accessor's existing user).</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtChannelInterceptor implements ChannelInterceptor {

    private static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtTokenProvider jwtTokenProvider;
    private final UserDetailsService userDetailsService;

    @Override
    public Message<?> preSend(@NonNull Message<?> message,
                              @NonNull MessageChannel channel) {
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) {
            return message;
        }

        // Only the CONNECT frame needs to carry the token; later frames reuse
        // the authenticated principal already bound to the session.
        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            Principal principal = accessor.getUser();
            if (principal == null) {
                String token = extractToken(accessor);
                if (!StringUtils.hasText(token) || !jwtTokenProvider.validateToken(token)) {
                    log.warn("STOMP CONNECT rejected: missing/invalid JWT");
                    throw new IllegalArgumentException(
                            "Missing or invalid JWT on STOMP CONNECT");
                }
                String username = jwtTokenProvider.getUsernameFromToken(token);
                UserDetails userDetails = userDetailsService.loadUserByUsername(username);
                principal = new UsernamePasswordAuthenticationToken(
                        userDetails, null, userDetails.getAuthorities());
                accessor.setUser(principal);
            }
            log.debug("STOMP CONNECT authenticated as '{}'",
                    accessor.getUser() != null ? accessor.getUser().getName() : "?");
        }
        return message;
    }

    private String extractToken(StompHeaderAccessor accessor) {
        List<String> headers = accessor.getNativeHeader(AUTHORIZATION_HEADER);
        if (headers != null && !headers.isEmpty()) {
            String bearer = headers.get(0);
            if (StringUtils.hasText(bearer) && bearer.startsWith(BEARER_PREFIX)) {
                return bearer.substring(BEARER_PREFIX.length());
            }
        }
        return null;
    }
}
