import { EventEmitter } from 'events';
import { vi } from 'vitest';

export class MockSimplePeer extends EventEmitter {
  constructor(options = {}) {
    super();
    this.initiator = !!options.initiator;
    this.trickle = !!options.trickle;
    this.stream = options.stream;
    this.destroyed = false;
    this.streams = [new global.MediaStream()];

    // Automatically emit initial signal if initiator
    if (this.initiator) {
      setTimeout(() => {
        if (!this.destroyed) {
          this.emit('signal', { type: 'offer', sdp: 'mock-sdp-offer' });
        }
      }, 10);
    }
  }

  signal(sig) {
    if (this.destroyed) return;
    if (!this.initiator && sig && sig.type === 'offer') {
      setTimeout(() => {
        if (!this.destroyed) {
          this.emit('signal', { type: 'answer', sdp: 'mock-sdp-answer' });
          this.emit('connect');
        }
      }, 10);
    } else if (this.initiator && sig && sig.type === 'answer') {
      setTimeout(() => {
        if (!this.destroyed) {
          this.emit('connect');
        }
      }, 10);
    }
  }

  destroy() {
    this.destroyed = true;
    this.emit('close');
    this.removeAllListeners();
  }
}

export default MockSimplePeer;
