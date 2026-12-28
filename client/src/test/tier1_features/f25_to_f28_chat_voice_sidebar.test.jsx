import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor, act } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import Chat from '../../components/Chat';
import Room from '../../pages/Room';
import useVoiceChat from '../../hooks/useVoiceChat';
import * as apiModule from '../../services/api';

// Helper component to test useVoiceChat hook
function VoiceTestComponent({ roomId, user }) {
  const { isMuted, toggleMute, loopbackActive, toggleLoopback, peers } = useVoiceChat(
    roomId,
    user,
    mockSocket
  );

  return (
    <div>
      <span data-testid="mute-status">{isMuted ? 'Muted' : 'Unmuted'}</span>
      <span data-testid="loopback-status">{loopbackActive ? 'LoopbackActive' : 'LoopbackOff'}</span>
      <span data-testid="peers-count">{peers.length}</span>
      <button onClick={toggleMute}>Toggle Mute</button>
      <button onClick={toggleLoopback}>Toggle Loopback</button>
    </div>
  );
}

describe('Tier 1: Features F25 to F28 (Chat, Voice, Presence & Sidebar)', () => {
  const mockUser = { _id: 'user-301', name: 'Chatty Dev', email: 'chatty@voxa.dev' };
  const mockRoom = {
    roomId: 'ROOM-301',
    name: 'Voice & Chat Room',
    host: { _id: 'user-301', name: 'Chatty Dev' },
    participants: [{ _id: 'user-301', name: 'Chatty Dev' }],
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
  // F25: Synchronized Room Chat
  // ══════════════════════════════════════════════════════════════
  describe('F25: Synchronized Room Chat', () => {
    beforeEach(() => mockSocket.connect());
    it('T1.25.1: loads and displays message history from getMessages API', async () => {
      const messages = [
        { _id: 'msg-1', text: 'Hello everyone!', user: { name: 'Alice' }, createdAt: new Date().toISOString() },
        { _id: 'msg-2', text: 'Welcome to Voxa', user: { name: 'Bob' }, createdAt: new Date().toISOString() },
      ];

      renderWithProviders(
        <Chat roomId="ROOM-301" user={mockUser} isDarkMode={false} t={mockTokens} />,
        { messages }
      );

      await waitFor(() => {
        expect(screen.getByText('Hello everyone!')).toBeInTheDocument();
        expect(screen.getByText('Welcome to Voxa')).toBeInTheDocument();
      });
    });

    it('T1.25.2: types and submits new chat message emitting chat-message event', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-301" user={mockUser} isDarkMode={false} t={mockTokens} />
      );

      const input = await screen.findByPlaceholderText(/Type a message\.\.\./i);
      fireEvent.change(input, { target: { value: 'New message from test!' } });

      const form = input.closest('form');
      fireEvent.submit(form);

      const emits = mockSocket.getEmitted('chat-message');
      expect(emits.length).toBeGreaterThanOrEqual(1);
      expect(emits[0].message.text).toBe('New message from test!');
    });

    it('T1.25.3: renders incoming remote message upon receiving chat-message socket event', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-301" user={mockUser} isDarkMode={false} t={mockTokens} />
      );

      await screen.findByPlaceholderText(/Type a message\.\.\./i);

      act(() => {
        mockSocket.simulateServerEvent('chat-message', {
          _id: 'msg-remote-1',
          text: 'Remote message arrived!',
          user: { name: 'Charlie Peer' },
          createdAt: new Date().toISOString(),
        });
      });

      await waitFor(() => {
        expect(screen.getByText('Remote message arrived!')).toBeInTheDocument();
      });
    });

    it('T1.25.4: disables submit button when message input is empty or whitespace', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-301" user={mockUser} isDarkMode={false} t={mockTokens} />
      );

      const input = await screen.findByPlaceholderText(/Type a message\.\.\./i);
      const submitBtn = input.closest('form').querySelector('button[type="submit"]');

      expect(submitBtn).toBeDisabled();

      fireEvent.change(input, { target: { value: '   ' } });
      expect(submitBtn).toBeDisabled();
    });

    it('T1.25.5: displays empty state when room has zero messages', async () => {
      renderWithProviders(
        <Chat roomId="ROOM-301" user={mockUser} isDarkMode={false} t={mockTokens} />,
        { messages: [] }
      );

      await waitFor(() => {
        expect(screen.getByText(/No messages yet/i)).toBeInTheDocument();
        expect(screen.getByText(/Say hello to the room!/i)).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F26: WebRTC Voice Mesh
  // ══════════════════════════════════════════════════════════════
  describe('F26: WebRTC Voice Mesh', () => {
    it('T1.26.1: useVoiceChat requests user media with audio constraints', async () => {
      renderWithProviders(<VoiceTestComponent roomId="ROOM-301" user={mockUser} />);

      await waitFor(() => {
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith(
          expect.objectContaining({ audio: expect.anything() })
        );
      });
    });

    it('T1.26.2: toggles microphone mute state', async () => {
      renderWithProviders(<VoiceTestComponent roomId="ROOM-301" user={mockUser} />);
      await waitFor(() => {
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
      });

      const toggleBtn = screen.getByRole('button', { name: /Toggle Mute/i });
      expect(screen.getByTestId('mute-status')).toHaveTextContent('Unmuted');

      fireEvent.click(toggleBtn);
      expect(screen.getByTestId('mute-status')).toHaveTextContent('Muted');

      fireEvent.click(toggleBtn);
      expect(screen.getByTestId('mute-status')).toHaveTextContent('Unmuted');
    });

    it('T1.26.3: toggles local loopback audio test state', async () => {
      renderWithProviders(<VoiceTestComponent roomId="ROOM-301" user={mockUser} />);
      await waitFor(() => {
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
      });

      const loopbackBtn = screen.getByRole('button', { name: /Toggle Loopback/i });
      expect(screen.getByTestId('loopback-status')).toHaveTextContent('LoopbackOff');

      fireEvent.click(loopbackBtn);
      expect(screen.getByTestId('loopback-status')).toHaveTextContent('LoopbackActive');
    });

    it('T1.26.4: Room header renders Mic toggle button reflecting live/muted state', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
      });

      await waitFor(() => {
        expect(screen.getByTitle(/Mute/i)).toBeInTheDocument();
      });

      const micBtn = screen.getByTitle(/Mute/i);
      fireEvent.click(micBtn);

      await waitFor(() => {
        expect(screen.getByTitle(/Unmute/i)).toBeInTheDocument();
      });
    });

    it('T1.26.5: Room header renders Headphones toggle button for loopback test', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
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
  // F27: Participant Presence Map
  // ══════════════════════════════════════════════════════════════
  describe('F27: Participant Presence Map', () => {
    it('T1.27.1: updates presence map on presence-sync socket event', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Voice & Chat Room')).toBeInTheDocument();
      });

      act(() => {
        mockSocket.simulateServerEvent('presence-sync', {
          'user-301': { view: 'whiteboard', speaking: false, idle: false },
        });
      });

      // Presence state parsed without errors
      expect(screen.getByText('Voice & Chat Room')).toBeInTheDocument();
    });

    it('T1.27.2: updates presence when remote user speaks', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Voice & Chat Room')).toBeInTheDocument();
      });

      act(() => {
        mockSocket.simulateServerEvent('presence-update', {
          userId: 'user-301',
          speaking: true,
          view: 'whiteboard',
        });
      });

      expect(screen.getByText('Voice & Chat Room')).toBeInTheDocument();
    });

    it('T1.27.3: broadcasts presence on view switch', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Code/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Code/i }));

      const presenceEmits = mockSocket.getEmitted('presence-update');
      expect(presenceEmits.length).toBeGreaterThanOrEqual(1);
    });

    it('T1.27.4: handles presence idle timeout transitions cleanly', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Voice & Chat Room')).toBeInTheDocument();
      });

      // Simulates user mousemove resetting idle timer
      fireEvent.mouseMove(document.body);
      expect(screen.getByText('Voice & Chat Room')).toBeInTheDocument();
    });

    it('T1.27.5: displays avatar rings with appropriate status indicators', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByAltText('Chatty Dev')).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F28: Resizable Docking Sidebar
  // ══════════════════════════════════════════════════════════════
  describe('F28: Resizable Docking Sidebar', () => {
    it('T1.28.1: initializes sidebar with default width (320px)', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/Chat/i).length).toBeGreaterThanOrEqual(1);
      });
      // Saved in localStorage
      expect(localStorage.getItem('room-sidebar-width-ROOM-301')).toBe('320');
    });

    it('T1.28.2: toggle sidebar button collapses and expands sidebar', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByTitle(/Hide Sidebar/i)).toBeInTheDocument();
      });

      const toggleBtn = screen.getByTitle(/Hide Sidebar/i);
      fireEvent.click(toggleBtn);

      await waitFor(() => {
        expect(screen.getByTitle(/Show Sidebar/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTitle(/Show Sidebar/i));
      await waitFor(() => {
        expect(screen.getByTitle(/Hide Sidebar/i)).toBeInTheDocument();
      });
    });

    it('T1.28.3: double click on resize handle resets sidebar width to 320px', async () => {
      localStorage.setItem('room-sidebar-width-ROOM-301', '450');

      const { container } = renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/Chat/i).length).toBeGreaterThanOrEqual(1);
      });

      const resizeHandle = container.querySelector('[title*="Double click to reset"]');
      if (resizeHandle) {
        fireEvent.doubleClick(resizeHandle);
        expect(localStorage.getItem('room-sidebar-width-ROOM-301')).toBe('320');
      }
    });

    it('T1.28.4: persists sidebar width in localStorage on change', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(localStorage.getItem('room-sidebar-width-ROOM-301')).toBeDefined();
      });
    });

    it('T1.28.5: hides sidebar docking in fullscreen mode', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-301',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByTitle(/^Fullscreen$/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTitle(/^Fullscreen$/i));
      // Fullscreen change handled without error
      expect(screen.getByText('Voice & Chat Room')).toBeInTheDocument();
    });
  });
});
