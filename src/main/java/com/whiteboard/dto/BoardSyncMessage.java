package com.whiteboard.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Delta payload exchanged over the WebSocket channel for real-time
 * collaboration (Sprint 3).
 *
 * <p>The frontend emits one of these messages whenever the Fabric.js canvas
 * changes — {@code object:added}, {@code object:modified},
 * {@code object:moving} or {@code object:removed} — and the server fans it out
 * to every other client subscribed to the same board. The payload carries only
 * the delta (a single object or a deletion id), never the full canvas, which
 * keeps messages tiny and the loop-prevention logic simple.</p>
 *
 * <h3>Event types</h3>
 * <ul>
 *   <li>{@code ADD} — a new object was added; {@code object} holds its
 *       Fabric.js serialised form.</li>
 *   <li>{@code MODIFY} — an existing object's geometry/style changed;
 *       {@code object} holds the updated serialised form.</li>
 *   <li>{@code MOVING} — high-frequency drag updates; same shape as MODIFY.</li>
 *   <li>{@code REMOVE} — an object was deleted; {@code objectId} identifies it.</li>
 *   <li>{@code CLEAR} — the whole canvas was cleared.</li>
 *   <li>{@code SELECTION} — cursor / selection presence (lightweight).</li>
 * </ul>
 *
 * <p>The server treats this DTO as an opaque envelope: it only inspects
 * {@code boardId} (to route the broadcast) and echoes the rest verbatim.</p>
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
public class BoardSyncMessage {

    /** The board the event applies to (routing key). */
    private String boardId;

    /** One of ADD / MODIFY / MOVING / REMOVE / CLEAR / SELECTION. */
    private String action;

    /** Stable Fabric object id (the Fabric {@code id} field we stamp on add). */
    private String objectId;

    /** Serialised Fabric object (absent for REMOVE / CLEAR). */
    private Object object;

    /** Username of the originating client (for loop prevention + cursors). */
    private String senderId;

    /** Monotonic client-side nonce used to deduplicate echoes. */
    private String nonce;

    /** Optional viewport/camera sync payload (pan / zoom). */
    private Object viewport;
}
