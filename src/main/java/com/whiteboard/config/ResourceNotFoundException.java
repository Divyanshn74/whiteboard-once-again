package com.whiteboard.config;

/**
 * Thrown when a requested resource (e.g. a board) cannot be found.
 *
 * <p>Handled by {@link GlobalExceptionHandler} and translated into an
 * HTTP 404 response.</p>
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }

    public ResourceNotFoundException(String resource, String id) {
        super(resource + " not found with id: " + id);
    }
}
