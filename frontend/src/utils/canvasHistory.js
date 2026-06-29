/**
 * canvasHistory — a tiny LIFO undo/redo stack for the Fabric canvas.
 *
 * The whiteboard engine pushes a serialised canvas snapshot after every
 * committed change (object:added, object:modified, object:removed — but
 * <em>not</em> during live drags which fire many intermediate frames). This
 * module stores the snapshots and exposes undo()/redo() predicates.
 *
 * Snapshots are stored as Fabric `canvas.toJSON()` objects (not strings) to
 * avoid repeated parse costs. A max depth guards memory.
 */

const MAX_DEPTH = 60

export function createCanvasHistory() {
  const past = []
  const future = []

  return {
    /** Push a new snapshot and clear the redo stack. */
    push(snapshot) {
      past.push(snapshot)
      if (past.length > MAX_DEPTH) past.shift()
      future.length = 0
    },
    /** Move one step back: returns the snapshot to restore, or null. */
    undo() {
      if (past.length <= 1) return null
      const current = past.pop()
      future.push(current)
      return past[past.length - 1]
    },
    /** Move one step forward: returns the snapshot to restore, or null. */
    redo() {
      if (future.length === 0) return null
      const next = future.pop()
      past.push(next)
      return next
    },
    canUndo() {
      return past.length > 1
    },
    canRedo() {
      return future.length > 0
    },
    /** Reset history (e.g. after loading a board). */
    reset(snapshot) {
      past.length = 0
      future.length = 0
      if (snapshot) past.push(snapshot)
    },
    /** Replace the top snapshot (used to coalesce rapid edits). */
    replaceTop(snapshot) {
      if (past.length) past[past.length - 1] = snapshot
      else past.push(snapshot)
    },
  }
}

export default { createCanvasHistory }
