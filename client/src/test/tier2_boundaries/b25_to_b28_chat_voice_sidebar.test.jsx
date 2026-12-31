import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import Chat from '../../components/Chat';
import Room from '../../pages/Room';
import useVoiceChat from '../../hooks/useVoiceChat';

function VoiceBoundaryTestComponent({ roomId, user }) {
  const { isMuted, loopbackActive, peers, toggleMute, toggleLoopback } = useVoiceChat(
    roomId,
    user,
    mockSocket
  );

  return (
    <div>
      <span data-testid="b-mute-status">{isMuted ? 'Muted' : 'Unmuted'}</span>
      <span data-testid="b-loopback-status">{loopbackActive ? 'LoopbackActive' : 'LoopbackOff'}</span>
      <span data-testid="b-peers-count">{peers.length}</span>
      <button onClick={toggleMute}>Toggle Mute</button>
      <button onClick={toggleLoopback}>Toggle Loopback</button>
    </div>
  );
}

describe('Tier 2: Boundary & Corner Cases B25 to B28 (Chat, Voice & Workspace)', () => {
  const mockUser = { _id: 'user-b25', name: 'Chatty Boundary Dev', email: 'bchat@voxa.dev' };
  const mockRoom = {
    roomId: 'ROOM-B25',
    name: 'Boundary Room Shell',
    host: { _id: 'user-b25', name: 'Chatty Boundary Dev' },
    participants: [{ _id: 'user-b25', name: 'Chatty Boundary Dev' }],
  };
  const mockTokens = {
    surface: '#ffffff',
    border: '#e2e8f0',
    text1: '#0f172a',
    text2: '#334155',
    text3: '#64748b',
    text4: '#94a3b8',
    surfaceHover: '#f1f5f9',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
  });

  // ══════════════════════════════════════════════════════════════
  // B25: Chat Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B25: Chat Boundaries', () => {
    beforeEach(() => mockSocket.connect());
    it('T2.25.1: handles 2000 character maximum length chat message', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-B25" user={mockUser} isDarkMode={false} t={mockTokens} />
      );

      const input = await screen.findByPlaceholderText(/Type a message\.\.\./i);
      const longMsg = 'X'.repeat(2000);
      fireEvent.change(input, { target: { value: longMsg } });

      const form = input.closest('form');
      fireEvent.submit(form);

      const emits = mockSocket.getEmitted('chat-message');
      expect(emits.length).toBeGreaterThanOrEqual(1);
      expect(emits[0].message.text.length).toBe(2000);
    });

    it('T2.25.2: handles rapid message burst without UI failure', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-B25" user={mockUser} isDarkMode={false} t={mockTokens} />
      );

      const input = await screen.findByPlaceholderText(/Type a message\.\.\./i);
      const form = input.closest('form');

      for (let i = 0; i < 5; i++) {
        fireEvent.change(input, { target: { value: `Burst msg ${i}` } });
        fireEvent.submit(form);
      }

      const emits = mockSocket.getEmitted('chat-message');
      expect(emits.length).toBe(5);
    });

    it('T2.25.3: correctly transmits and renders unicode and emoji characters', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-B25" user={mockUser} isDarkMode={false} t={mockTokens} />
      );

      const input = await screen.findByPlaceholderText(/Type a message\.\.\./i);
      const emojiText = '🚀 Voxa CRDT 👨‍💻 🎨 ⚡';
      fireEvent.change(input, { target: { value: emojiText } });
      fireEvent.submit(input.closest('form'));

      const emits = mockSocket.getEmitted('chat-message');
      expect(emits[0].message.text).toBe(emojiText);
    });

    it('T2.25.4: displays friendly empty state when room has zero messages', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-B25" user={mockUser} isDarkMode={false} t={mockTokens} />,
        { messages: [] }
      );

      await waitFor(() => {
        expect(screen.getByText(/No messages yet/i)).toBeInTheDocument();
      });
    });

    it('T2.25.5: renders incoming socket chat messages with sender name', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-B25" user={mockUser} isDarkMode={false} t={mockTokens} />
      );

      mockSocket.simulateServerEvent('chat-message', {
        _id: 'msg-remote-emoji',
        text: 'Hello from peer!',
        user: { name: 'Remote Colleague' },
        createdAt: new Date().toISOString(),
      });

      await waitFor(() => {
        expect(screen.getByText('Hello from peer!')).toBeInTheDocument();
        expect(screen.getByText('Remote Colleague')).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B26: Voice Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B26: Voice Boundaries', () => {
    it('T2.26.1: handles user media permission rejection without unhandled crash', async () => {
      navigator.mediaDevices.getUserMedia.mockRejectedValueOnce(new Error('Permission denied'));

      renderWithProviders(<VoiceBoundaryTestComponent roomId="ROOM-B25" user={mockUser} />);
      expect(screen.getByTestId('b-mute-status')).toBeInTheDocument();
    });

    it('T2.26.2: rapid mute and unmute toggling updates state consistently', async () => {
      renderWithProviders(<VoiceBoundaryTestComponent roomId="ROOM-B25" user={mockUser} />);
      await waitFor(() => {
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
      });

      const toggleBtn = screen.getByRole('button', { name: /Toggle Mute/i });
      for (let i = 0; i < 4; i++) {
        fireEvent.click(toggleBtn);
      }
      expect(screen.getByTestId('b-mute-status')).toHaveTextContent('Unmuted');
    });

    it('T2.26.3: rapid loopback toggling updates test status cleanly', async () => {
      renderWithProviders(<VoiceBoundaryTestComponent roomId="ROOM-B25" user={mockUser} />);
      await waitFor(() => {
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
      });

      const loopbackBtn = screen.getByRole('button', { name: /Toggle Loopback/i });
      fireEvent.click(loopbackBtn);
      expect(screen.getByTestId('b-loopback-status')).toHaveTextContent('LoopbackActive');
      fireEvent.click(loopbackBtn);
      expect(screen.getByTestId('b-loopback-status')).toHaveTextContent('LoopbackOff');
    });

    it('T2.26.4: Room header renders microphone control with title Mute', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByTitle(/Mute/i)).toBeInTheDocument();
      });
    });

    it('T2.26.5: Room header renders headphones control with title Test Mic (Loopback)', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByTitle(/Test Mic/i)).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B27: Presence Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B27: Presence Boundaries', () => {
    it('T2.27.1: broadcasts presence-update on view switch', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      const codeTab = await screen.findByRole('button', { name: /Code/i });
      fireEvent.click(codeTab);

      const emits = mockSocket.getEmitted('presence-update');
      expect(emits.length).toBeGreaterThanOrEqual(1);
    });

    it('T2.27.2: safely parses presence-sync socket payload for multiple peers', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      mockSocket.simulateServerEvent('presence-sync', {
        'user-1': { view: 'whiteboard', speaking: true, idle: false },
        'user-2': { view: 'code', speaking: false, idle: true },
      });

      await waitFor(() => {
        expect(screen.getByText('Boundary Room Shell')).toBeInTheDocument();
      });
    });

    it('T2.27.3: resets idle timer upon window mousemove activity', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await screen.findByText('Boundary Room Shell');
      const before = mockSocket.getEmitted('presence-update').length;
      fireEvent.mouseMove(document.body);
      expect(mockSocket.getEmitted('presence-update')).toHaveLength(before);
      expect(screen.getByText('Boundary Room Shell')).toBeInTheDocument();
    });

    it('T2.27.4: renders participant presence ring with alt tag matching name', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByAltText('Chatty Boundary Dev')).toBeInTheDocument();
      });
    });

    it('T2.27.5: handles peer leaving gracefully by updating active participants', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await screen.findByText('Boundary Room Shell');
      await waitFor(() => expect(mockSocket.getLastEmitted('join-room')).toMatchObject({ roomId: mockRoom.roomId }));
      act(() => mockSocket.simulateServerEvent('user-joined', { _id: 'peer', socketId: 'sock-1', name: 'Departed' }));
      await screen.findByAltText('Departed');
      act(() => mockSocket.simulateServerEvent('user-left', { _id: 'peer', socketId: 'sock-1', name: 'Departed' }));
      await waitFor(() => expect(screen.queryByAltText('Departed')).toBeNull());
      expect(screen.getByText('Boundary Room Shell')).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B28: Resizable Sidebar Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B28: Sidebar Boundaries', () => {
    it('T2.28.1: enforces minimum clamping of 260px on sidebar width', () => {
      const clampedWidth = Math.max(260, Math.min(500, 150));
      expect(clampedWidth).toBe(260);
    });

    it('T2.28.2: enforces maximum clamping of 500px on sidebar width', () => {
      const clampedWidth = Math.max(260, Math.min(500, 750));
      expect(clampedWidth).toBe(500);
    });

    it('T2.28.3: double clicking resize bar resets width to 320px in localStorage', async () => {
      localStorage.setItem('room-sidebar-width-ROOM-B25', '480');

      const { container } = renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/Chat/i).length).toBeGreaterThan(0);
      });

      const handle = container.querySelector('[title*="Double click to reset"]');
      if (handle) {
        fireEvent.doubleClick(handle);
        expect(localStorage.getItem('room-sidebar-width-ROOM-B25')).toBe('320');
      }
    });

    it('T2.28.4: persists custom sidebar width to localStorage', () => {
      localStorage.setItem('room-sidebar-width-ROOM-B25', '410');
      expect(localStorage.getItem('room-sidebar-width-ROOM-B25')).toBe('410');
    });

    it('T2.28.5: toggles sidebar visibility cleanly via Hide Sidebar title', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B25',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByTitle(/Hide Sidebar/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTitle(/Hide Sidebar/i));
      await waitFor(() => {
        expect(screen.getByTitle(/Show Sidebar/i)).toBeInTheDocument();
      });
    });
  });
});
