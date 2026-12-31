import { vi } from 'vitest';

export class MockSocket {
  constructor() {
    this.listeners = new Map();
    this.emittedEvents = [];
    this.connected = false;
    this.id = 'mock-socket-client-1';
    this.auth = {};
    this.io = {
      on: vi.fn(),
      off: vi.fn(),
    };
  }

  connect() {
    this.connected = true;
    this.simulateServerEvent('connect');
    return this;
  }

  disconnect() {
    this.connected = false;
    this.simulateServerEvent('disconnect');
    return this;
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(handler);
    return this;
  }

  off(event, handler) {
    if (!handler) {
      this.listeners.delete(event);
    } else {
      const set = this.listeners.get(event);
      if (set) {
        set.delete(handler);
        if (set.size === 0) this.listeners.delete(event);
      }
    }
    return this;
  }

  timeout() {
    return { emit: (event, payload, callback) => {
      this.emit(event, payload);
      callback?.(null, { saved: true, message: payload.message });
    } };
  }

  emit(event, payload, callback) {
    this.emittedEvents.push({ event, payload, timestamp: Date.now() });
    if (callback) callback();
    return this;
  }

  // ── Test Simulation Helpers ──

  /** Simulate receiving an event from server */
  simulateServerEvent(event, data) {
    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.forEach((fn) => {
        try {
          fn(data);
        } catch (err) {
          console.error(`Error in socket listener for ${event}:`, err);
        }
      });
    }
  }

  /** Find all events emitted by the client for a specific event name */
  getEmitted(event) {
    return this.emittedEvents.filter((e) => e.event === event).map((e) => e.payload);
  }

  /** Get last emitted event payload */
  getLastEmitted(event) {
    const matches = this.getEmitted(event);
    return matches.length > 0 ? matches[matches.length - 1] : null;
  }

  /** Reset event emission history and listeners */
  reset() {
    this.emittedEvents = [];
    this.listeners.clear();
    this.connected = false;
  }
}

export const mockSocket = new MockSocket();

export const connectSocket = vi.fn(() => {
  mockSocket.auth = {
    token: localStorage.getItem('voxaToken') || '',
  };
  mockSocket.connect();
});

export default mockSocket;
