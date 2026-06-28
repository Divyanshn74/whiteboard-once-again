package com.whiteboard.service;

import com.whiteboard.dto.AuthResponse;
import com.whiteboard.dto.LoginRequest;
import com.whiteboard.dto.RegisterRequest;
import com.whiteboard.model.User;
import com.whiteboard.repository.UserRepository;
import com.whiteboard.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Service that encapsulates user registration and login logic.
 *
 * <p>On registration the password is BCrypt-hashed before being persisted.
 * On login the credentials are validated through Spring Security's
 * {@link AuthenticationManager} and, on success, a JWT is issued.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;

    /**
     * Register a new user.
     *
     * @return an {@link AuthResponse} containing the freshly issued JWT
     * @throws IllegalStateException if the username or email is already taken
     */
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new IllegalStateException("Username is already taken: " + request.getUsername());
        }
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalStateException("Email is already in use: " + request.getEmail());
        }

        User user = User.builder()
                .username(request.getUsername())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .build();

        User saved = userRepository.save(user);
        log.info("Registered new user '{}' (id={})", saved.getUsername(), saved.getId());

        String token = jwtTokenProvider.generateTokenFromUsername(saved.getUsername());
        return buildAuthResponse(token, saved);
    }

    /**
     * Authenticate a user and issue a JWT.
     *
     * @return an {@link AuthResponse} containing the JWT
     */
    public AuthResponse login(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getUsername(), request.getPassword()));

        String token = jwtTokenProvider.generateToken(authentication);
        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow();
        log.info("User '{}' logged in", user.getUsername());

        return buildAuthResponse(token, user);
    }

    private AuthResponse buildAuthResponse(String token, User user) {
        return AuthResponse.builder()
                .token(token)
                .tokenType("Bearer")
                .userId(user.getId())
                .username(user.getUsername())
                .build();
    }
}
