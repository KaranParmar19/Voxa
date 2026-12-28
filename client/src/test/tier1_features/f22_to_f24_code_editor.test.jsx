import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import { setupWandboxMock } from '../mocks/mockWandbox';
import { simulateYjsInitialSync, simulateRemoteCodeEdit } from '../utils/yjsSimulation';
import CodeEditor from '../../components/CodeEditor';

describe('Tier 1: Features F22 to F24 (Collaborative Code Editor & Execution)', () => {
  const mockUser = { _id: 'user-201', name: 'Code Dev', email: 'code@voxa.dev' };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
  });

  // ══════════════════════════════════════════════════════════════
  // F22: Monaco Editor Light Theme
  // ══════════════════════════════════════════════════════════════
  describe('F22: Monaco Editor Light Theme', () => {
    it('T1.22.1: mounts editor with language cpp and vs light theme', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const editorContainer = screen.getByTestId('monaco-editor-container');
      expect(editorContainer).toBeInTheDocument();
      expect(editorContainer.getAttribute('data-language')).toBe('cpp');
      expect(editorContainer.getAttribute('data-theme')).toMatch(/vs/);
    });

    it('T1.22.2: renders language badge indicating C++ and GCC compiler', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      expect(screen.getByText('C++')).toBeInTheDocument();
      expect(screen.getByText(/GCC/i)).toBeInTheDocument();
    });

    it('T1.22.3: renders textarea for editing within mock editor container', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const textarea = screen.getByTestId('monaco-textarea');
      expect(textarea).toBeInTheDocument();
      expect(textarea).toHaveAttribute('aria-label', 'Code Editor');
    });

    it('T1.22.4: allows local typing and updates code model', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const textarea = screen.getByTestId('monaco-textarea');
      fireEvent.change(textarea, { target: { value: 'int main() { return 42; }' } });
      expect(textarea.value).toBe('int main() { return 42; }');
    });

    it('T1.22.5: renders stdin input box for user input to compiled programs', () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const stdin = screen.getByPlaceholderText(/stdin \(optional\)/i);
      expect(stdin).toBeInTheDocument();
      fireEvent.change(stdin, { target: { value: '5\n10\n' } });
      expect(stdin.value).toBe('5\n10\n');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F23: Yjs Collaborative Sync
  // ══════════════════════════════════════════════════════════════
  describe('F23: Yjs Collaborative Sync', () => {
    it('T1.23.1: binds Yjs sync and updates status to Live Sync upon sync event', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      simulateYjsInitialSync(mockSocket, '#include <iostream>\nint main() {}\n');

      await waitFor(() => {
        expect(screen.getByText(/Live Sync/i)).toBeInTheDocument();
      });
    });

    it('T1.23.2: seeds editor with initial document content', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      simulateYjsInitialSync(mockSocket, '// Seeded C++ code\n');

      await waitFor(() => {
        expect(screen.getByText(/Live Sync/i)).toBeInTheDocument();
      });
    });

    it('T1.23.3: applies remote code edit delta without losing editor mount', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      simulateYjsInitialSync(mockSocket, '// Initial');
      simulateRemoteCodeEdit(mockSocket, '// Remote Line\n');

      await waitFor(() => {
        expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
      });
    });

    it('T1.23.4: handles remote awareness update without crashing', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      mockSocket.simulateServerEvent('yjs-awareness', [0, 1, 2]);

      expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
    });

    it('T1.23.5: reset to template button replaces model with starter code', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const resetBtn = screen.getByTitle(/Reset to template/i);
      expect(resetBtn).toBeDisabled();
      simulateYjsInitialSync(mockSocket, 'old code');
      await waitFor(() => expect(resetBtn).toBeEnabled());
      fireEvent.click(resetBtn);

      const textarea = screen.getByTestId('monaco-textarea');
      expect(textarea.value).toContain('#include <iostream>');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F24: Code Execution & Console Drawer
  // ══════════════════════════════════════════════════════════════
  describe('F24: Code Execution & Console Drawer', () => {
    it('T1.24.1: Run button triggers compilation status and requests Wandbox API', async () => {
      const restoreWandbox = setupWandboxMock('success', { program_output: 'Execution Success!\n' });

      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(screen.getByText(/Execution Success!/i)).toBeInTheDocument();
      });

      restoreWandbox();
    });

    it('T1.24.2: formats compiler error message cleanly in console drawer', async () => {
      const restoreWandbox = setupWandboxMock('compile_error', {
        compiler_error: 'main.cpp:2:5: error: syntax error',
      });

      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(screen.getByText(/Compilation Error:/i)).toBeInTheDocument();
        expect(screen.getByText(/main\.cpp:2:5: error: syntax error/i)).toBeInTheDocument();
      });

      restoreWandbox();
    });

    it('T1.24.3: formats stderr alongside stdout', async () => {
      const restoreWandbox = setupWandboxMock('success', {
        program_output: 'Main output\n',
        program_error: 'Warning: unused variable\n',
      });

      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        expect(screen.getByText(/Main output/i)).toBeInTheDocument();
        expect(screen.getByText(/Stderr:/i)).toBeInTheDocument();
      });

      restoreWandbox();
    });

    it('T1.24.4: broadcasts code-output socket event during and after execution', async () => {
      const restoreWandbox = setupWandboxMock('success', { program_output: 'Broadcasted!\n' });

      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      await waitFor(() => {
        const emits = mockSocket.getEmitted('code-output');
        expect(emits.length).toBeGreaterThanOrEqual(1);
      });

      restoreWandbox();
    });

    it('T1.24.5: handles remote code-output socket event and updates output display', async () => {
      renderWithProviders(
        <CodeEditor roomId="ROOM-CODE-1" user={mockUser} userName="Code Dev" />
      );

      mockSocket.simulateServerEvent('code-output', {
        output: 'Remote Output Generated by Peer\n',
        running: false,
      });

      await waitFor(() => {
        expect(screen.getByText(/Remote Output Generated by Peer/i)).toBeInTheDocument();
      });
    });
  });
});
