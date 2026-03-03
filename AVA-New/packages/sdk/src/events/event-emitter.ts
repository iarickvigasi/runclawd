export class EventEmitter<TEvents extends object> {
  private listeners = new Map<keyof TEvents, Set<(event: unknown) => void>>();

  on<TKey extends keyof TEvents>(
    eventName: TKey,
    handler: (event: TEvents[TKey]) => void
  ): () => void {
    const set = this.listeners.get(eventName) ?? new Set<(event: unknown) => void>();
    set.add(handler as (event: unknown) => void);
    this.listeners.set(eventName, set);

    return () => {
      set.delete(handler as (event: unknown) => void);
      if (set.size === 0) {
        this.listeners.delete(eventName);
      }
    };
  }

  emit<TKey extends keyof TEvents>(eventName: TKey, payload: TEvents[TKey]): void {
    const handlers = this.listeners.get(eventName);
    if (!handlers) {
      return;
    }

    for (const handler of handlers) {
      handler(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
