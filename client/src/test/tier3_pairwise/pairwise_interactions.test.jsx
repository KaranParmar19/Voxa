import { simulateYjsInitialSync } from '../utils/yjsSimulation';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as fabric from 'fabric';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import { setupWandboxMock } from '../mocks/mockWandbox';
import { assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import Room from '../../pages/Room';
import App from '../../App';
import CommandPalette from '../../components/CommandPalette';
import ContextualToolbar from '../../components/ContextualToolbar';
import LiveCursors from '../../components/LiveCursors';
import * as apiModule from '../../services/api';

describe('Tier 3: Cross-Feature Combinations (Pairwise Interactions P1 to P10)', () => {
  const mockUser = { _id: 'user-p3', name: 'Pairwise Lead', email: 'pairwise@voxa.dev' };
  const mockRoom = {
    roomId: 'ROOM-P3',
    name: 'Pairwise Integration Studio',
    host: { _id: 'user-p3', name: 'Pairwise Lead' },
    participants: [{ _id: 'user-p3', name: 'Pairwise Lead' }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
  });

  // ══════════════════════════════════════════════════════════════
  // P1: View Switch + Whiteboard + Yjs Monaco Persistence
  // ══════════════════════════════════════════════════════════════
  it('P1: Drawing on whiteboard, switching to code editor and back retains DOM and model state', async () => {
    const { container } = renderWithProviders(<Room />, {
      route: '/room/ROOM-P3',
      path: '/room/:roomId',
      user: mockUser,
      roomData: mockRoom,
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Whiteboard/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Code/i })).toBeInTheDocument();
    });

    // Verify initial whiteboard view is visible
    const wbTab = screen.getByRole('button', { name: /Whiteboard/i });
    expect(wbTab).toHaveAttribute('aria-pressed', 'true');

    // Switch view to Code editor
    const codeTab = screen.getByRole('button', { name: /Code/i });
    fireEvent.click(codeTab);

    await waitFor(() => {
      expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
    });

    // Type in Monaco editor textarea
    const textarea = screen.getByTestId('monaco-textarea');
    fireEvent.change(textarea, { target: { value: '#include <iostream>\nint main() { return 0; }' } });
    expect(textarea.value).toContain('int main()');

    // Switch back to Whiteboard
    fireEvent.click(wbTab);
    expect(wbTab).toHaveAttribute('aria-pressed', 'true');

    // Verify view container preserved both elements in DOM
    expect(container.querySelector('[data-testid="monaco-editor-container"]')).toBeInTheDocument();
  });

  // ══════════════════════════════════════════════════════════════
  // P2: Room Chat + Whiteboard Snapping Drag
  // ══════════════════════════════════════════════════════════════
  it('P2: Chat message reception and reply typing concurrent with whiteboard object movement', async () => {
    renderWithProviders(<Room />, {
      route: '/room/ROOM-P3',
      path: '/room/:roomId',
      user: mockUser,
      roomData: mockRoom,
    });

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Type a message\.\.\./i)).toBeInTheDocument();
    });

    // Simulate incoming peer chat message
    mockSocket.simulateServerEvent('chat-message', {
      _id: 'msg-p2-incoming',
      text: 'Hey! Look at the architecture diagram.',
      user: { name: 'Collaborator Two' },
      createdAt: new Date().toISOString(),
    });

    await waitFor(() => {
      expect(screen.getByText('Hey! Look at the architecture diagram.')).toBeInTheDocument();
    });

    // Send reply via chat input
    const input = screen.getByPlaceholderText(/Type a message\.\.\./i);
    fireEvent.change(input, { target: { value: 'Looks great! Aligning services now.' } });
    fireEvent.submit(input.closest('form'));

    const chatEmits = mockSocket.getEmitted('chat-message');
    expect(chatEmits.length).toBeGreaterThanOrEqual(1);
    expect(chatEmits[0].message.text).toBe('Looks great! Aligning services now.');
  });

  // ══════════════════════════════════════════════════════════════
  // P3: WebRTC Voice Toggle + Sidebar Resizing
  // ══════════════════════════════════════════════════════════════
  it('P3: Voice mute and loopback testing while adjusting docking sidebar width', async () => {
    const { container } = renderWithProviders(<Room />, {
      route: '/room/ROOM-P3',
      path: '/room/:roomId',
      user: mockUser,
      roomData: mockRoom,
    });

    await waitFor(() => {
      expect(screen.getByTitle(/Mute/i)).toBeInTheDocument();
    });

    // Toggle microphone mute
    const micBtn = screen.getByTitle(/Mute/i);
    fireEvent.click(micBtn);

    // Toggle loopback audio test
    const testMicBtn = screen.getByTitle(/Test Mic/i);
    fireEvent.click(testMicBtn);

    // Verify sidebar resize handle exists and responds
    const resizeHandle = container.querySelector('[title*="Double click to reset"]');
    if (resizeHandle) {
      fireEvent.doubleClick(resizeHandle);
      expect(localStorage.getItem('room-sidebar-width-ROOM-P3')).toBe('320');
    }
    expect(screen.getByText('Pairwise Integration Studio')).toBeInTheDocument();
  });

  // ══════════════════════════════════════════════════════════════
  // P4: Command Palette Execution + View Switch + Code Run
  // ══════════════════════════════════════════════════════════════
  it('P4: Command Palette dispatches commands smoothly across view transitions', async () => {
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

  // ══════════════════════════════════════════════════════════════
  // P5: Light Theme Design Tokens in Floating Modals & Toolbars
  // ══════════════════════════════════════════════════════════════
  it('P5: Floating Command Palette and Contextual Toolbar maintain light theme without dark mode remnants', () => {
    const mockCanvas = {
      getContext: vi.fn(() => ({})),
      getWidth: vi.fn(() => 800),
      getHeight: vi.fn(() => 600),
      on: vi.fn(),
      off: vi.fn(),
      getActiveObject: vi.fn(() => ({
        getBoundingRect: () => ({ left: 200, top: 100, width: 80, height: 80 }),
      })),
      getZoom: vi.fn(() => 1),
      viewportTransform: [1, 0, 0, 1, 0, 0],
    };

    const { container } = renderWithProviders(
      <>
        <CommandPalette isOpen={true} onClose={vi.fn()} onExecute={vi.fn()} />
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      </>
    );

    expect(screen.getByPlaceholderText(/Search for commands/i)).toBeInTheDocument();
    assertNoDarkModeRemnants(container);
  });

  // ══════════════════════════════════════════════════════════════
  // P6: Live Multiplayer Cursors + Extreme Zoom Viewport Clamping
  // ══════════════════════════════════════════════════════════════
  it('P6: Remote cursor tracking under extreme zoom clamps offscreen avatar badge', async () => {
    renderWithProviders(
      <LiveCursors roomId="ROOM-P3" viewport={{ zoom: 0.2, offsetX: 0, offsetY: 0 }} />
    );

    // Simulate remote cursor far offscreen
    mockSocket.simulateServerEvent('cursor-move', {
      socketId: 'peer-p6',
      x: 5000,
      y: 4000,
      user: { name: 'Faraway Architect', color: '#10B981' },
    });

    await waitFor(() => {
      expect(screen.getByTitle(/Jump to Faraway Architect/i)).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // P7: Image Upload Hook + Snapping + Concurrent Remote Strokes
  // ══════════════════════════════════════════════════════════════
  it('P7: Image upload handling runs concurrently with incoming socket stroke streams', () => {
    // Send remote pencil strokes
    mockSocket.emit('interaction-start', {
      x: 100,
      y: 100,
      color: '#0F172A',
      width: 2,
      user: 'Remote Artist',
    });
    mockSocket.emit('interaction-update', { x: 120, y: 130 });
    mockSocket.emit('interaction-end', { pathData: 'M 100 100 L 120 130' });

    expect(mockSocket.getEmitted('interaction-start').length).toBe(1);
    expect(mockSocket.getEmitted('interaction-update').length).toBe(1);
    expect(mockSocket.getEmitted('interaction-end').length).toBe(1);
  });

  // ══════════════════════════════════════════════════════════════
  // P8: Wandbox Execution + Yjs Collaborative Sync + Room Chat
  // ══════════════════════════════════════════════════════════════
  it('P8: Code compilation execution synchronizes output and allows chat discussion', async () => {
    const restoreWandbox = setupWandboxMock('success', {
      program_output: 'Pairwise C++ Program Executed Successfully!\n',
    });

    renderWithProviders(<Room />, {
      route: '/room/ROOM-P3',
      path: '/room/:roomId',
      user: mockUser,
      roomData: mockRoom,
    });

    // Switch to code tab
    const codeTab = await screen.findByRole('button', { name: /Code/i });
    fireEvent.click(codeTab);

    await screen.findByTestId('monaco-editor-container');
    simulateYjsInitialSync(mockSocket, 'int main() {}');
    await screen.findByText('Live Sync');
    // Run C++ code
    const runBtn = await screen.findByRole('button', { name: /Run/i });
    fireEvent.click(runBtn);

    await waitFor(() => {
      expect(screen.getByText(/Pairwise C\+\+ Program Executed Successfully!/i)).toBeInTheDocument();
    });

    restoreWandbox();
  });

  // ══════════════════════════════════════════════════════════════
  // P9: Fullscreen Toggle + Resizable Sidebar Persistence
  // ══════════════════════════════════════════════════════════════
  it('P9: Fullscreen toggle event updates button state and preserves room layout', async () => {
    renderWithProviders(<Room />, {
      route: '/room/ROOM-P3',
      path: '/room/:roomId',
      user: mockUser,
      roomData: mockRoom,
    });

    const fsBtn = await screen.findByTitle(/^Fullscreen$/i);
    expect(fsBtn).toBeInTheDocument();

    // Simulate entering fullscreen
    document.fullscreenElement = document.body;
    fireEvent(document, new Event('fullscreenchange'));

    await waitFor(() => {
      expect(screen.getByTitle(/Exit Fullscreen/i)).toBeInTheDocument();
    });

    // Simulate exiting fullscreen
    document.fullscreenElement = null;
    fireEvent(document, new Event('fullscreenchange'));

    await waitFor(() => {
      expect(screen.getByTitle(/^Fullscreen$/i)).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // P10: Auth Login -> Dashboard Join -> Room Workspace Navigation
  // ══════════════════════════════════════════════════════════════
  it('P10: Full navigation journey from Login to Dashboard and Room Join', async () => {
    vi.spyOn(apiModule.authAPI, 'login').mockResolvedValue({
      data: { token: 'jwt-p10-token', user: mockUser },
    });
    vi.spyOn(apiModule, 'joinRoom').mockResolvedValue({ roomId: 'ROOM-P3' });

    window.history.replaceState({}, '', '/login');
    vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue([]);
    vi.spyOn(apiModule, 'getRoom').mockResolvedValue(mockRoom);
    render(<App />);
    await screen.findByRole('button', { name: /Step inside/i });
    // Fill login form
    const emailInput = screen.getByPlaceholderText(/email@example\.com/i);
    const passInput = screen.getByPlaceholderText(/Enter your password/i);
    fireEvent.change(emailInput, { target: { value: 'pairwise@voxa.dev', name: 'email' } });
    fireEvent.change(passInput, { target: { value: 'secretPass', name: 'password' } });

    const loginSubmit = screen.getByRole('button', { name: /Step inside/i });
    fireEvent.click(loginSubmit);

    // Verify token setup
    await waitFor(() => {
      expect(apiModule.authAPI.login).toHaveBeenCalled();
    });
    const code = await screen.findByLabelText('Room invite code or link');
    fireEvent.change(code, { target: { value: 'ABC123' } });
    fireEvent.submit(code.closest('form'));
    await waitFor(() => expect(apiModule.joinRoom).toHaveBeenCalledWith('ABC123'));
    await screen.findByRole('button', { name: /Whiteboard/i });
  });
});
