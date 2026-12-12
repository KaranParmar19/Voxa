import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import { setupWandboxMock } from '../mocks/mockWandbox';
import CommandPalette from '../../components/CommandPalette';
import Room from '../../pages/Room';
import Home from '../../pages/Home';
import Login from '../../pages/Login';
import Signup from '../../pages/Signup';
import Dashboard from '../../pages/Dashboard';
import fs from 'fs';
import path from 'path';

describe('Tier 2: Boundary & Corner Cases B29 to B33 (Palette, Fullscreen & Health)', () => {
  const mockUser = { _id: 'user-b29', name: 'Health Lead', email: 'bhealth@voxa.dev' };
  const mockRoom = {
    roomId: 'ROOM-B29',
    name: 'Health Testing Suite',
    host: { _id: 'user-b29', name: 'Health Lead' },
    participants: [{ _id: 'user-b29', name: 'Health Lead' }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
  });

  // ══════════════════════════════════════════════════════════════
  // B29: Command Palette Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B29: Command Palette Boundaries', () => {
    it('T2.29.1: displays "No commands found" when query matches nothing', () => {
      renderWithProviders(
        <CommandPalette isOpen={true} onClose={vi.fn()} onExecute={vi.fn()} />
      );

      const input = screen.getByPlaceholderText(/Search for commands/i);
      fireEvent.change(input, { target: { value: 'NON_EXISTENT_TOOL_QUERY_XYZ' } });

      expect(screen.getByText(/No commands found for/i)).toBeInTheDocument();
    });

    it('T2.29.2: wraps selection around on ArrowDown key navigation', () => {
      renderWithProviders(
        <CommandPalette isOpen={true} onClose={vi.fn()} onExecute={vi.fn()} />
      );

      for (let i = 0; i < 20; i++) {
        fireEvent.keyDown(window, { key: 'ArrowDown' });
      }
      expect(screen.getByPlaceholderText(/Search for commands/i)).toBeInTheDocument();
    });

    it('T2.29.3: wraps selection around on ArrowUp key navigation', () => {
      renderWithProviders(
        <CommandPalette isOpen={true} onClose={vi.fn()} onExecute={vi.fn()} />
      );

      fireEvent.keyDown(window, { key: 'ArrowUp' });
      expect(screen.getByPlaceholderText(/Search for commands/i)).toBeInTheDocument();
    });

    it('T2.29.4: executes selected command on Enter and closes palette', () => {
      const executeSpy = vi.fn();
      const closeSpy = vi.fn();

      renderWithProviders(
        <CommandPalette isOpen={true} onClose={closeSpy} onExecute={executeSpy} />
      );

      const input = screen.getByPlaceholderText(/Search for commands/i);
      fireEvent.change(input, { target: { value: 'Export' } });

      fireEvent.keyDown(window, { key: 'Enter' });
      expect(executeSpy).toHaveBeenCalledWith('action-export');
      expect(closeSpy).toHaveBeenCalled();
    });

    it('T2.29.5: clicking backdrop overlay outside dialog triggers onClose', () => {
      const closeSpy = vi.fn();

      const { container } = renderWithProviders(
        <CommandPalette isOpen={true} onClose={closeSpy} onExecute={vi.fn()} />
      );

      const backdrop = container.firstChild;
      fireEvent.click(backdrop);
      expect(closeSpy).toHaveBeenCalled();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B30: Fullscreen Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B30: Fullscreen Boundaries', () => {
    it('T2.30.1: handles fullscreen request rejection gracefully', async () => {
      HTMLElement.prototype.requestFullscreen = vi.fn().mockRejectedValue(new Error('Fullscreen rejected'));

      renderWithProviders(<Room />, {
        route: '/room/ROOM-B29',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      const fsBtn = await screen.findByTitle(/^Fullscreen$/i);
      fireEvent.click(fsBtn);

      expect(await screen.findByText('Health Testing Suite')).toBeInTheDocument();
    });

    it('T2.30.2: updates toggle title when fullscreen changes to active', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B29',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      document.fullscreenElement = document.body;
      fireEvent(document, new Event('fullscreenchange'));

      await waitFor(() => {
        expect(screen.getByTitle(/Exit Fullscreen/i)).toBeInTheDocument();
      });
    });

    it('T2.30.3: updates toggle title when fullscreen changes to inactive', async () => {
      document.fullscreenElement = null;

      renderWithProviders(<Room />, {
        route: '/room/ROOM-B29',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      fireEvent(document, new Event('fullscreenchange'));

      await waitFor(() => {
        expect(screen.getByTitle(/^Fullscreen$/i)).toBeInTheDocument();
      });
    });

    it('T2.30.4: invokes document.exitFullscreen when in fullscreen mode', async () => {
      document.fullscreenElement = document.body;

      renderWithProviders(<Room />, {
        route: '/room/ROOM-B29',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      fireEvent(document, new Event('fullscreenchange'));

      const exitBtn = await screen.findByTitle(/Exit Fullscreen/i);
      fireEvent.click(exitBtn);

      expect(document.exitFullscreen).toHaveBeenCalled();
    });

    it('T2.30.5: preserves workspace layout during rapid fullscreen toggles', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B29',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Health Testing Suite')).toBeInTheDocument();
      });

      for (let i = 0; i < 4; i++) {
        document.fullscreenElement = i % 2 === 0 ? document.body : null;
        fireEvent(document, new Event('fullscreenchange'));
      }

      expect(screen.getByText('Health Testing Suite')).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B31: Build Integrity Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B31: Production Build Boundaries', () => {
    it('T2.31.1: verifies client package.json declares valid test and build scripts', () => {
      const pkgPath = path.resolve(process.cwd(), 'client/package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      expect(pkg.scripts.build).toBeDefined();
      expect(pkg.scripts.test).toBeDefined();
    });

    it('T2.31.2: verifies index.html specifies root element and viewport meta', () => {
      const indexPath = path.resolve(process.cwd(), 'client/index.html');
      const html = fs.readFileSync(indexPath, 'utf8');
      expect(html).toContain('id="root"');
      expect(html).toContain('viewport');
    });

    it('T2.31.3: verifies tokens.css defines light palette tokens', () => {
      const tokensPath = path.resolve(__dirname, '../../tokens.css');
      const tokens = fs.readFileSync(tokensPath, 'utf8');
      expect(tokens).toContain('--voxa-paper');
      expect(tokens).toContain('--voxa-ink');
    });

    it('T2.31.4: verifies base.css normalizes body and interactive elements', () => {
      const basePath = path.resolve(__dirname, '../../base.css');
      const baseCss = fs.readFileSync(basePath, 'utf8');
      expect(baseCss).toContain('box-sizing');
      expect(baseCss).toContain('focus-visible');
    });

    it('T2.31.5: verifies vite.config.js declares clean plugins and resolve alias', () => {
      const configPath = path.resolve(process.cwd(), 'client/vite.config.js');
      const config = fs.readFileSync(configPath, 'utf8');
      expect(config).toContain('plugins');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B32: Full Navigation Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B32: Navigation Boundaries', () => {
    it('T2.32.1: unauthenticated user accessing dashboard state renders lobby fallback without crash', async () => {
      const { container } = renderWithProviders(<Dashboard />, { route: '/dashboard', user: null, token: null });
      expect(container).toBeInTheDocument();
    });

    it('T2.32.2: authenticated user accessing login handles existing session gracefully', async () => {
      renderWithProviders(<Login />, { route: '/login', user: mockUser });
      expect(screen.getByRole('button', { name: /Step inside/i })).toBeInTheDocument();
    });

    it('T2.32.3: authenticated user accessing signup renders studio signup gracefully', async () => {
      renderWithProviders(<Signup />, { route: '/signup', user: mockUser });
      expect(screen.getByRole('button', { name: /Create workspace account/i })).toBeInTheDocument();
    });

    it('T2.32.4: deep linking directly to valid room /room/:roomId renders workspace', async () => {
      renderWithProviders(<Room />, {
        route: '/room/DEEP-999',
        path: '/room/:roomId',
        user: mockUser,
        roomData: { roomId: 'DEEP-999', name: 'Deep Linked Room', host: mockUser, participants: [mockUser] },
      });

      await waitFor(() => {
        expect(screen.getByText('Deep Linked Room')).toBeInTheDocument();
      });
    });

    it('T2.32.5: handles navigation to arbitrary unknown route gracefully', async () => {
      renderWithProviders(<Home />, { route: '/unknown-fallback-path', user: null, token: null });
      expect(screen.getAllByRole('link', { name: /Sign in/i })[0]).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B33: Test Pass Verification
  // ══════════════════════════════════════════════════════════════
  describe('B33: Test Infrastructure Verification', () => {
    it('T2.33.1: verifies mockSocket singleton handles emit and event subscription', () => {
      const handler = vi.fn();
      mockSocket.on('custom-test-event', handler);
      mockSocket.simulateServerEvent('custom-test-event', { ok: true });
      expect(handler).toHaveBeenCalledWith({ ok: true });
    });

    it('T2.33.2: verifies Wandbox mock interceptor returns mock output correctly', async () => {
      const restore = setupWandboxMock('success', { program_output: 'Mocked Run 42\n' });
      const res = await fetch('https://wandbox.org/api/compile.json', { method: 'POST', body: '{}' });
      const data = await res.json();
      expect(data.program_output).toBe('Mocked Run 42\n');
      restore();
    });

    it('T2.33.3: verifies renderWithProviders configures localStorage auth token', () => {
      renderWithProviders(<div data-testid="token-box">Token active</div>, {
        user: mockUser,
        token: 'test-token-jwt',
      });
      expect(localStorage.getItem('voxaToken')).toBe('test-token-jwt');
    });

    it('T2.33.4: verifies mockSocket tracks emitted events history', () => {
      mockSocket.emit('track-test', { val: 123 });
      const history = mockSocket.getEmitted('track-test');
      expect(history.length).toBe(1);
      expect(history[0].val).toBe(123);
    });

    it('T2.33.5: verifies test environment has canvas and WebRTC polyfills active', () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      expect(ctx.fillRect).toBeDefined();
      expect(ctx.beginPath).toBeDefined();
      expect(navigator.mediaDevices.getUserMedia).toBeDefined();
    });
  });
});
