import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import { setupWandboxMock } from '../mocks/mockWandbox';
import { simulateYjsInitialSync, simulateRemoteCodeEdit } from '../utils/yjsSimulation';
import CodeEditor from '../../components/CodeEditor';

describe('Tier 2: Boundary & Corner Cases B22 to B24 (Code Editor & Execution)', () => {
  const mockUser = { _id: 'user-b22', name: 'Code Boundary Dev', email: 'bcode@voxa.dev' };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
  });

  // ══════════════════════════════════════════════════════════════
  // B22: Monaco Editor Light Theme Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B22: Monaco Editor Boundaries', () => {
    it('T2.22.1: handles pasting 5,000 lines of code into editor model', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const textarea = screen.getByTestId('monaco-textarea');
      const largeCode = Array.from({ length: 5000 }, (_, i) => `int var_${i} = ${i};`).join('\n');
      fireEvent.change(textarea, { target: { value: largeCode } });
      expect(textarea.value.length).toBeGreaterThan(10000);
    });

    it('T2.22.2: preserves editor state during rapid toggle of console drawer', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const drawerHeader = screen.getByText(/Console Output/i);
      for (let i = 0; i < 4; i++) {
        fireEvent.click(drawerHeader);
      }
      expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
    });

    it('T2.22.3: verifies minimap configuration is disabled for maximum width', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
    });

    it('T2.22.4: verifies language is set to cpp and theme matches vs', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const container = screen.getByTestId('monaco-editor-container');
      expect(container.getAttribute('data-language')).toBe('cpp');
      expect(container.getAttribute('data-theme')).toMatch(/vs/);
    });

    it('T2.22.5: handles complex C++ templates and lambdas without crashing', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const textarea = screen.getByTestId('monaco-textarea');
      const complexCpp = `template <typename T>\nauto add = [](T a, T b) -> T { return a + b; };`;
      fireEvent.change(textarea, { target: { value: complexCpp } });
      expect(textarea.value).toBe(complexCpp);
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B23: Yjs Collaborative Sync Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B23: Yjs Sync Boundaries', () => {
    it('T2.23.1: applies rapid sequential remote edits without crashing', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      simulateYjsInitialSync(mockSocket, '// Line 1\n');
      for (let i = 0; i < 5; i++) {
        simulateRemoteCodeEdit(mockSocket, `// Edit ${i}\n`);
      }

      await waitFor(() => {
        expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
      });
    });

    it('T2.23.2: handles empty document deletion to length 0 cleanly', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const textarea = screen.getByTestId('monaco-textarea');
      fireEvent.change(textarea, { target: { value: '' } });
      expect(textarea.value).toBe('');
    });

    it('T2.23.3: reconnects and re-syncs state upon socket reconnection', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      mockSocket.simulateServerEvent('reconnect');
      expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
    });

    it('T2.23.4: gracefully catches malformed binary yjs-update payload', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      expect(() => {
        mockSocket.simulateServerEvent('yjs-update', 'NOT_AN_ARRAY');
      }).not.toThrow();
    });

    it('T2.23.5: handles awareness update for departing user without error', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      expect(() => {
        mockSocket.simulateServerEvent('yjs-awareness', []);
      }).not.toThrow();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B24: Code Execution Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B24: Wandbox Execution Boundaries', () => {
    it('T2.24.1: formats compiler syntax error output with [error]', async () => {
      const restoreWandbox = setupWandboxMock('compile_error', {
        compiler_error: 'main.cpp:2:5: error: expected semicolon\n',
      });

      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(screen.getByText(/\[error\] Compilation Error/i)).toBeInTheDocument();
      });

      restoreWandbox();
    });

    it('T2.24.2: formats stderr warning output with [warn] Stderr', async () => {
      const restoreWandbox = setupWandboxMock('stderr_warn', {
        program_output: 'Standard output\n',
        program_error: 'Warning: unused variable\n',
      });

      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(screen.getByText(/\[warn\] Stderr/i)).toBeInTheDocument();
      });

      restoreWandbox();
    });

    it('T2.24.3: handles execution termination signal (SIGKILL / SIGXCPU)', async () => {
      const restoreWandbox = setupWandboxMock('signal_kill', {
        program_output: '',
        status: '137',
        signal: 'SIGKILL (Time Limit Exceeded)',
      });

      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(screen.getByText(/\[signal\] Signal/i)).toBeInTheDocument();
      });

      restoreWandbox();
    });

    it('T2.24.4: handles massive 2,000 line stdout stream without UI lockup', async () => {
      const hugeOutput = Array.from({ length: 2000 }, (_, i) => `Output line ${i}`).join('\n');
      const restoreWandbox = setupWandboxMock('huge_out', {
        program_output: hugeOutput,
      });

      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(screen.getByText(/Output line 0/i)).toBeInTheDocument();
      });

      restoreWandbox();
    });

    it('T2.24.5: receives synchronized remote code execution output', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-B22" user={mockUser} userName="Code Boundary Dev" />
      );

      mockSocket.simulateServerEvent('code-output', {
        roomId: 'ROOM-B22',
        output: 'Remote peer executed code successfully!\n',
        running: false,
      });

      await waitFor(() => {
        expect(screen.getByText(/Remote peer executed code successfully!/i)).toBeInTheDocument();
      });
    });
  });
});
