export type LiveEvent = { type: string; data: unknown };
type Listener = (event: LiveEvent) => void;

/** In-process pub/sub keyed by workspace; feeds the SSE stream. */
export class EventBus {
  private listeners = new Map<string, Set<Listener>>();

  subscribe(workspaceId: string, listener: Listener) {
    let set = this.listeners.get(workspaceId);
    if (!set) this.listeners.set(workspaceId, set = new Set());
    set.add(listener);
    return () => {
      set!.delete(listener);
      if (!set!.size) this.listeners.delete(workspaceId);
    };
  }

  publish(workspaceId: string, type: string, data: unknown = {}) {
    for (const listener of this.listeners.get(workspaceId) ?? []) {
      try { listener({ type, data }); } catch { /* a broken stream must not affect others */ }
    }
  }

  subscribers(workspaceId: string) {
    return this.listeners.get(workspaceId)?.size ?? 0;
  }
}
