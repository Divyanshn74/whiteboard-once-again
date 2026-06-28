package com.whiteboard.security;

import com.whiteboard.model.User;
import com.whiteboard.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Convenience helper for retrieving the currently authenticated user from
 * the Spring Security context.
 */
@Component
@RequiredArgsConstructor
public class SecurityUtils {

    private final UserRepository userRepository;

    /**
     * @return the username of the current authenticated principal, or empty
     *         if no one is authenticated.
     */
    public Optional<String> getCurrentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof UserDetails)) {
            return Optional.empty();
        }
        return Optional.of(((UserDetails) auth.getPrincipal()).getUsername());
    }

    /**
     * @return the fully-loaded {@link User} document for the current
     *         authenticated principal, or empty if no one is authenticated.
     */
    public Optional<User> getCurrentUser() {
        return getCurrentUsername().flatMap(userRepository::findByUsername);
    }

    /**
     * @return the ID of the current authenticated user.
     * @throws IllegalStateException if no user is authenticated.
     */
    public String getCurrentUserId() {
        return getCurrentUser()
                .orElseThrow(() -> new IllegalStateException("No authenticated user in context"))
                .getId();
    }
}
