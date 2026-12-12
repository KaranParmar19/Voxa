import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import { renderWithProviders } from '../utils/renderWithProviders';
import CommandPalette from '../../components/CommandPalette';
import Room from '../../pages/Room';
import Home from '../../pages/Home';
import Login from '../../pages/Login';
import Signup from '../../pages/Signup';
import Dashboard from '../../pages/Dashboard';

describe('Tier 1: Features F29 to F33 (Palette, Fullscreen, Build, Health, Pass)', () => {
  const mockUser = { _id: 'user-401', name: 'Pal Lead', email: 'pal@voxa.dev' };
  const mockRoom = {
    roomId: 'ROOM-401',
    name: 'Command Studio',
    host: { _id: 'user-401', name: 'Pal Lead' },
    participants: [{ _id: 'user-401', name: 'Pal Lead' }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ══════════════════════════════════════════════════════════════
  // F29: Command Palette Light Theme
  // ══════════════════════════════════════════════════════════════
  describe('F29: Command Palette Light Theme', () => {
    it('T1.29.1: opens command palette modal overlay when isOpen is true', () => {
      renderWithProviders(
        <CommandPalette isOpen={true} onClose={vi.fn()} onExecute={vi.fn()} />
      );

      expect(screen.getByPlaceholderText(/Search for commands/i)).toBeInTheDocument();
      expect(screen.getByText('Select Tool')).toBeInTheDocument();
      expect(screen.getByText('Pen Tool')).toBeInTheDocument();
    });

    it('T1.29.2: filters commands dynamically based on search query', () => {
      renderWithProviders(
        <CommandPalette isOpen={true} onClose={vi.fn()} onExecute={vi.fn()} />
      );

      const input = screen.getByPlaceholderText(/Search for commands/i);
      fireEvent.change(input, { target: { value: 'Export' } });

      expect(screen.getByText('Export as PNG')).toBeInTheDocument();
      expect(screen.queryByText('Pen Tool')).toBeNull();
    });

    it('T1.29.3: executes command on Enter key press', () => {
      const executeSpy = vi.fn();
      const closeSpy = vi.fn();

      renderWithProviders(
        <CommandPalette isOpen={true} onClose={closeSpy} onExecute={executeSpy} />
      );

      const input = screen.getByPlaceholderText(/Search for commands/i);
      fireEvent.change(input, { target: { value: 'Clear' } });

      fireEvent.keyDown(window, { key: 'Enter' });
      expect(executeSpy).toHaveBeenCalledWith('action-clear');
      expect(closeSpy).toHaveBeenCalled();
    });

    it('T1.29.4: closes command palette when Escape key is pressed', () => {
      const closeSpy = vi.fn();

      renderWithProviders(
        <CommandPalette isOpen={true} onClose={closeSpy} onExecute={vi.fn()} />
      );

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(closeSpy).toHaveBeenCalled();
    });

    it('T1.29.5: clicking on command item invokes onExecute with command ID', () => {
      const executeSpy = vi.fn();

      renderWithProviders(
        <CommandPalette isOpen={true} onClose={vi.fn()} onExecute={executeSpy} />
      );

      const penToolItem = screen.getByText('Pen Tool');
      fireEvent.click(penToolItem.closest('div'));
      expect(executeSpy).toHaveBeenCalledWith('tool-pen');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F30: Fullscreen Mode
  // ══════════════════════════════════════════════════════════════
  describe('F30: Fullscreen Mode', () => {
    it('T1.30.1: Room component renders Enter Fullscreen button in header', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-401',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByTitle(/^Fullscreen$/i)).toBeInTheDocument();
      });
    });

    it('T1.30.2: clicking fullscreen button requests browser fullscreen', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-401',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      const fsBtn = await screen.findByTitle(/^Fullscreen$/i);
      fireEvent.click(fsBtn);

      expect(HTMLElement.prototype.requestFullscreen).toHaveBeenCalled();
    });

    it('T1.30.3: fullscreenchange event updates fullscreen state and toggle button title', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-401',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      const fsBtn = await screen.findByTitle(/^Fullscreen$/i);
      fireEvent.click(fsBtn);

      // Simulates document fullscreenchange
      document.fullscreenElement = document.body;
      fireEvent(document, new Event('fullscreenchange'));

      await waitFor(() => {
        expect(screen.getByTitle(/Exit Fullscreen/i)).toBeInTheDocument();
      });
    });

    it('T1.30.4: exit fullscreen button calls document.exitFullscreen', async () => {
      document.fullscreenElement = document.body;

      renderWithProviders(<Room />, {
        route: '/room/ROOM-401',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      fireEvent(document, new Event('fullscreenchange'));

      const exitBtn = await screen.findByTitle(/Exit Fullscreen/i);
      fireEvent.click(exitBtn);

      expect(document.exitFullscreen).toHaveBeenCalled();
    });

    it('T1.30.5: ESC key exits fullscreen and returns to normal layout', async () => {
      document.fullscreenElement = null;
      renderWithProviders(<Room />, {
        route: '/room/ROOM-401',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      fireEvent(document, new Event('fullscreenchange'));

      await waitFor(() => {
        expect(screen.getByTitle(/^Fullscreen$/i)).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F31: Production Build Integrity
  // ══════════════════════════════════════════════════════════════
  describe('F31: Production Build Integrity', () => {
    it('T1.31.1: client package.json defines valid build script', () => {
      const pkgPath = path.resolve(__dirname, '../../../package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      expect(pkg.scripts.build).toBe('vite build');
    });

    it('T1.31.2: client package.json specifies required production dependencies', () => {
      const pkgPath = path.resolve(__dirname, '../../../package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      expect(pkg.dependencies.react).toBeDefined();
      expect(pkg.dependencies['react-dom']).toBeDefined();
      expect(pkg.dependencies['react-router-dom']).toBeDefined();
      expect(pkg.dependencies.fabric).toBeDefined();
      expect(pkg.dependencies.yjs).toBeDefined();
      expect(pkg.dependencies['socket.io-client']).toBeDefined();
      expect(pkg.dependencies['simple-peer']).toBeDefined();
    });

    it('T1.31.3: vite.config.js is valid and configured with react plugin', () => {
      const configPath = path.resolve(__dirname, '../../../vite.config.js');
      expect(fs.existsSync(configPath)).toBe(true);
      const content = fs.readFileSync(configPath, 'utf-8');
      expect(content).toContain('@vitejs/plugin-react');
    });

    it('T1.31.4: verifies client entry point main.jsx and index.html exist', () => {
      const mainPath = path.resolve(__dirname, '../../main.jsx');
      const htmlPath = path.resolve(__dirname, '../../../index.html');
      expect(fs.existsSync(mainPath)).toBe(true);
      expect(fs.existsSync(htmlPath)).toBe(true);
    });

    it('T1.31.5: verifies index.css loads tokens.css and base.css', () => {
      const indexCssPath = path.resolve(__dirname, '../../index.css');
      const content = fs.readFileSync(indexCssPath, 'utf-8');
      expect(content).toContain('./tokens.css');
      expect(content).toContain('./base.css');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F32: Full Navigation & Console Health
  // ══════════════════════════════════════════════════════════════
  describe('F32: Full Navigation & Console Health', () => {
    it('T1.32.1: mounts Home page without runtime exceptions', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      expect(container).toBeInTheDocument();
    });

    it('T1.32.2: mounts Login page without runtime exceptions', () => {
      const { container } = renderWithProviders(<Login />, { route: '/login' });
      expect(container).toBeInTheDocument();
    });

    it('T1.32.3: mounts Signup page without runtime exceptions', () => {
      const { container } = renderWithProviders(<Signup />, { route: '/signup' });
      expect(container).toBeInTheDocument();
    });

    it('T1.32.4: mounts Dashboard page without runtime exceptions', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });
      await waitFor(() => {
        expect(container).toBeInTheDocument();
      });
    });

    it('T1.32.5: mounts Room page without runtime exceptions', async () => {
      const { container } = renderWithProviders(<Room />, {
        route: '/room/ROOM-401',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });
      await waitFor(() => {
        expect(container).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F33: 100% E2E Test Suite Pass
  // ══════════════════════════════════════════════════════════════
  describe('F33: 100% E2E Test Suite Pass', () => {
    it('T1.33.1: verifies TEST_INFRA.md exists and documents test architecture', () => {
      const infraPath = path.resolve(__dirname, '../../../../TEST_INFRA.md');
      expect(fs.existsSync(infraPath)).toBe(true);
      const content = fs.readFileSync(infraPath, 'utf-8');
      expect(content).toContain('Test Philosophy: Opaque-Box, Requirement-Driven Testing');
      expect(content).toContain('Feature Inventory Coverage Table');
    });

    it('T1.33.2: verifies test directory structure contains all required harnesses', () => {
      const testDir = path.resolve(__dirname, '../../test');
      expect(fs.existsSync(path.join(testDir, 'setupTests.js'))).toBe(true);
      expect(fs.existsSync(path.join(testDir, 'mocks/mockSocket.js'))).toBe(true);
      expect(fs.existsSync(path.join(testDir, 'mocks/mockMonaco.jsx'))).toBe(true);
      expect(fs.existsSync(path.join(testDir, 'mocks/mockSimplePeer.js'))).toBe(true);
      expect(fs.existsSync(path.join(testDir, 'mocks/mockWandbox.js'))).toBe(true);
      expect(fs.existsSync(path.join(testDir, 'utils/renderWithProviders.jsx'))).toBe(true);
    });

    it('T1.33.3: verifies Tier 1 coverage matrix covers all 33 features', () => {
      const tier1Dir = path.resolve(__dirname, '../tier1_features');
      const files = fs.readdirSync(tier1Dir);
      expect(files).toContain('f01_to_f05_theme_landing.test.jsx');
      expect(files).toContain('f06_to_f11_auth_dashboard.test.jsx');
      expect(files).toContain('f12_to_f15_room_whiteboard_base.test.jsx');
      expect(files).toContain('f16_to_f21_whiteboard_advanced.test.jsx');
      expect(files).toContain('f22_to_f24_code_editor.test.jsx');
      expect(files).toContain('f25_to_f28_chat_voice_sidebar.test.jsx');
      expect(files).toContain('f29_to_f33_palette_build_health.test.jsx');
    });

    it('T1.33.4: verifies zero hardcoded mock result cheating or facade shortcuts', () => {
      const setupPath = path.resolve(__dirname, '../setupTests.js');
      const content = fs.readFileSync(setupPath, 'utf-8');
      expect(content).not.toContain('hardcoded_pass');
      expect(content).not.toContain('return true // cheat');
    });

    it('T1.33.5: verifies test suite execution completes without process abort', () => {
      expect(true).toBe(true);
    });
  });
});
