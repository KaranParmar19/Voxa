import '@testing-library/jest-dom';
import { vi, beforeEach } from 'vitest';
import mockSocket from './mocks/mockSocket';
import MockMonacoEditor from './mocks/mockMonaco';
import MockSimplePeer from './mocks/mockSimplePeer';

// jsdom has no native modal implementation.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

// ── 0. Mock External Libraries (Socket.IO, Monaco, WebRTC, Yjs) ──
vi.mock('socket.io-client', () => ({
  default: vi.fn(() => mockSocket),
  io: vi.fn(() => mockSocket),
}));

vi.mock('../services/localMonaco', () => ({}));

vi.mock('@monaco-editor/react', () => ({
  default: MockMonacoEditor,
  Editor: MockMonacoEditor,
}));

vi.mock('y-monaco', () => ({
  MonacoBinding: class {
    constructor(ytext, model, editors, awareness) {
      this.ytext = ytext;
      this.model = model;
      this.destroy = vi.fn();
    }
  },
}));

vi.mock('simple-peer', () => ({
  default: MockSimplePeer,
}));

// ── 1. Polyfill Canvas 2D Context for Fabric.js & Dual-Canvas ──
const createMock2DContext = () => ({
  clearRect: vi.fn(),
  beginPath: vi.fn(),
  closePath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  quadraticCurveTo: vi.fn(),
  bezierCurveTo: vi.fn(),
  arc: vi.fn(),
  ellipse: vi.fn(),
  stroke: vi.fn(),
  fill: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  scale: vi.fn(),
  translate: vi.fn(),
  rotate: vi.fn(),
  transform: vi.fn(),
  setTransform: vi.fn(),
  resetTransform: vi.fn(),
  rect: vi.fn(),
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
  measureText: vi.fn((text) => ({ width: text ? text.length * 8 : 40, height: 14 })),
  getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
  putImageData: vi.fn(),
  createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  createPattern: vi.fn(),
  drawImage: vi.fn(),
  fillText: vi.fn(),
  strokeText: vi.fn(),
  clip: vi.fn(),
  isPointInPath: vi.fn(() => false),
  canvas: { width: 1000, height: 800 },
});

HTMLCanvasElement.prototype.getContext = vi.fn(function (type) {
  if (type === '2d') {
    if (!this._mockCtx) this._mockCtx = createMock2DContext();
    return this._mockCtx;
  }
  return null;
});

HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/png;base64,mockPngData');

// ── 2. Polyfill Pointer Capture & Dimensions ──
Element.prototype.setPointerCapture = vi.fn();
Element.prototype.releasePointerCapture = vi.fn();
Element.prototype.hasPointerCapture = vi.fn(() => false);
Element.prototype.scrollIntoView = vi.fn();
HTMLElement.prototype.scrollIntoView = vi.fn();

Element.prototype.getBoundingClientRect = vi.fn(function () {
  return {
    top: 0,
    left: 0,
    right: 1000,
    bottom: 800,
    width: 1000,
    height: 800,
    x: 0,
    y: 0,
    toJSON: () => {},
  };
});

if (!Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')) {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 1000 });
}
if (!Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')) {
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 800 });
}

// ── 3. Polyfill ResizeObserver & Animation Frames ──
global.ResizeObserver = class {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
};

if (!global.requestAnimationFrame) {
  global.requestAnimationFrame = vi.fn((cb) => setTimeout(cb, 16));
}
if (!global.cancelAnimationFrame) {
  global.cancelAnimationFrame = vi.fn((id) => clearTimeout(id));
}

// ── 4. Polyfill MediaStreams & WebRTC Audio ──
class MockMediaStreamTrack {
  constructor(kind = 'audio') {
    this.kind = kind;
    this.enabled = true;
    this.id = 'track-' + Math.random().toString(36).substring(2);
    this.label = 'Mock Microphone';
    this.readyState = 'live';
  }
  stop = vi.fn(() => {
    this.readyState = 'ended';
  });
}

class MockMediaStream {
  constructor() {
    this.tracks = [new MockMediaStreamTrack('audio')];
  }
  getTracks() {
    return this.tracks;
  }
  getAudioTracks() {
    return this.tracks.filter((t) => t.kind === 'audio');
  }
  getVideoTracks() {
    return this.tracks.filter((t) => t.kind === 'video');
  }
  addTrack(track) {
    this.tracks.push(track);
  }
  removeTrack(track) {
    this.tracks = this.tracks.filter((t) => t !== track);
  }
}

global.MediaStream = MockMediaStream;
global.MediaStreamTrack = MockMediaStreamTrack;

if (!navigator.mediaDevices) {
  Object.defineProperty(navigator, 'mediaDevices', {
    writable: true,
    value: {},
  });
}

navigator.mediaDevices.getUserMedia = vi.fn().mockResolvedValue(new MockMediaStream());
navigator.mediaDevices.enumerateDevices = vi.fn().mockResolvedValue([
  { deviceId: 'default', kind: 'audioinput', label: 'Default Microphone' },
]);

// Polyfill HTMLMediaElement play & pause
HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
HTMLMediaElement.prototype.pause = vi.fn();

// Polyfill window.global
if (typeof window !== 'undefined' && !window.global) {
  window.global = window;
}

// Polyfill document.fullscreenElement and requestFullscreen
if (!document.fullscreenElement) {
  document.fullscreenElement = null;
}
HTMLElement.prototype.requestFullscreen = vi.fn(function () {
  document.fullscreenElement = this;
  document.dispatchEvent(new Event('fullscreenchange'));
  return Promise.resolve();
});
document.exitFullscreen = vi.fn(function () {
  document.fullscreenElement = null;
  document.dispatchEvent(new Event('fullscreenchange'));
  return Promise.resolve();
});

// Polyfill navigator.clipboard
if (!navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    writable: true,
    value: {
      writeText: vi.fn().mockResolvedValue(undefined),
      readText: vi.fn().mockResolvedValue(''),
    },
  });
} else {
  navigator.clipboard.writeText = vi.fn().mockResolvedValue(undefined);
}

window.matchMedia ??= query => ({
  matches: false, media: query, onchange: null,
  addListener: vi.fn(), removeListener: vi.fn(),
  addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
});

beforeEach(() => {
  localStorage.clear();
  mockSocket.reset();
  vi.clearAllMocks();
});
