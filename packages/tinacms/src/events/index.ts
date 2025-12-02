import type { TinaEvent, TinaEventType } from "../types";

type EventHandler<T = unknown> = (payload: T) => void;

export class TinaEventBus {
  private handlers: Map<TinaEventType, Set<EventHandler>> = new Map();

  on<T = unknown>(event: TinaEventType, handler: EventHandler<T>): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler as EventHandler);

    // Return unsubscribe function
    return () => this.off(event, handler);
  }

  off<T = unknown>(event: TinaEventType, handler: EventHandler<T>): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.delete(handler as EventHandler);
    }
  }

  emit<T = unknown>(event: TinaEventType, payload: T): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.forEach((handler) => handler(payload));
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}

// PostMessage wrapper for iframe communication
export class TinaPostMessage {
  private targetWindow: Window | null = null;
  private eventBus: TinaEventBus;

  constructor(eventBus: TinaEventBus) {
    this.eventBus = eventBus;
    this.setupListener();
  }

  setTargetWindow(win: Window): void {
    this.targetWindow = win;
  }

  private setupListener(): void {
    if (typeof window === "undefined") return;

    window.addEventListener("message", (event) => {
      // Security: validate origin in production
      const data = event.data as TinaEvent;

      if (data && data.type && data.type.startsWith("tina:")) {
        this.eventBus.emit(data.type, data.payload);
      }
    });
  }

  send<T = unknown>(type: TinaEventType, payload: T): void {
    if (!this.targetWindow) {
      console.warn("[TinaCMS] No target window set for postMessage");
      return;
    }

    const message: TinaEvent<T> = { type, payload };
    this.targetWindow.postMessage(message, "*"); // Use specific origin in production
  }

  // Convenience methods
  sendToParent<T = unknown>(type: TinaEventType, payload: T): void {
    if (typeof window === "undefined" || !window.parent) return;

    const message: TinaEvent<T> = { type, payload };
    window.parent.postMessage(message, "*");
  }
}

// Create singleton instances
export const tinaEventBus = new TinaEventBus();
export const tinaPostMessage = new TinaPostMessage(tinaEventBus);
