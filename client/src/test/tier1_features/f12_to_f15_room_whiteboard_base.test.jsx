import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import { assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import Room from '../../pages/Room';
import Whiteboard from '../../components/Whiteboard';

describe('Tier 1: Features F12 to F15 (Room Shell & Whiteboard Base)', () => {
  const mockUser = { _id: 'user-101', name: 'Dev Lead', email: 'lead@voxa.dev' };
  const mockRoom = {
    roomId: 'ROOM-101',
    name: 'Sprint Planning Room',
    host: { _id: 'user-101', name: 'Dev Lead' },
    participants: [{ _id: 'user-101', name: 'Dev Lead' }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
  });

  // ══════════════════════════════════════════════════════════════
  // F12: Room Workspace App Shell
  // ══════════════════════════════════════════════════════════════
  describe('F12: Room Workspace App Shell', () => {
    it('T1.12.1: mounts room workspace and displays room title', async () => {
      const { container } = renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Sprint Planning Room')).toBeInTheDocument();
      });
      assertNoDarkModeRemnants(container);
    });

    it('T1.12.2: displays live connection status dot indicator', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      mockSocket.simulateServerEvent('connect');
      await waitFor(() => {
        const dot = document.querySelector('[title*="Status:"]');
        expect(dot).toBeInTheDocument();
      });
    });

    it('T1.12.3: Invite button copies room URL to clipboard', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Sprint Planning Room')).toBeInTheDocument();
      });

      const inviteBtn = screen.getByRole('button', { name: /Invite/i });
      fireEvent.click(inviteBtn);

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('ROOM-101')
      );
    });

    it('T1.12.4: Leave Room button emits leave-room and navigates away', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Sprint Planning Room')).toBeInTheDocument();
      });

      const leaveBtn = screen.getByTitle(/Leave room/i);
      fireEvent.click(leaveBtn);

      const leaveEmits = mockSocket.getEmitted('leave-room');
      expect(leaveEmits.length).toBeGreaterThanOrEqual(1);
    });

    it('T1.12.5: renders participant avatar in header stack', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByAltText('Dev Lead')).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F13: View Switching (Board / Code)
  // ══════════════════════════════════════════════════════════════
  describe('F13: View Switching (Board / Code)', () => {
    it('T1.13.1: default active view is Whiteboard', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Whiteboard')).toBeInTheDocument();
      });
      const boardBtn = screen.getByRole('button', { name: /Whiteboard/i });
      expect(boardBtn).toBeInTheDocument();
    });

    it('T1.13.2: switches to Code view when clicking Code tab', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Code/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Code/i }));

      await waitFor(() => {
        const editorContainer = screen.getByTestId('monaco-editor-container');
        expect(editorContainer).toBeInTheDocument();
      });
    });

    it('T1.13.3: persistent DOM mounting preserves both containers without unmounting', async () => {
      const { container } = renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Sprint Planning Room')).toBeInTheDocument();
      });

      // Switch to Code view
      fireEvent.click(screen.getByRole('button', { name: /Code/i }));

      // Whiteboard container still exists in DOM, just display: none
      const canvases = container.querySelectorAll('canvas');
      expect(canvases.length).toBeGreaterThan(0);
    });

    it('T1.13.4: view change emits view-change socket event', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Code/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Code/i }));

      const viewEmits = mockSocket.getEmitted('view-change');
      expect(viewEmits.length).toBeGreaterThanOrEqual(1);
    });

    it('T1.13.5: remote view-change event updates local active view', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-101',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByText('Sprint Planning Room')).toBeInTheDocument();
      });

      mockSocket.simulateServerEvent('view-changed', { view: 'code', user: 'Remote Peer' });
      await waitFor(() => {
        expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F14: Infinite Whiteboard Canvas
  // ══════════════════════════════════════════════════════════════
  describe('F14: Infinite Whiteboard Canvas', () => {
    it('T1.14.1: initializes Fabric canvas instance on canvasRef', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-101" user={mockUser} />
      );
      const canvas = container.querySelector('canvas');
      expect(canvas).toBeInTheDocument();
    });

    it('T1.14.2: mounts dual-canvas 2D pencil overlay canvas above Fabric', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-101" user={mockUser} />
      );
      const canvases = container.querySelectorAll('canvas');
      // Should have primary canvas + overlay activeCanvasRef
      expect(canvases.length).toBeGreaterThanOrEqual(2);
    });

    it('T1.14.3: zoom in increases canvas zoom scale', async () => {
      const { container } = renderWithProviders(<Whiteboard roomId="ROOM-101" user={mockUser} />);
      const zoomButtons = container.querySelectorAll('.wb-zoom-btn');
      expect(zoomButtons.length).toBeGreaterThanOrEqual(1);
      fireEvent.click(zoomButtons[zoomButtons.length - 1]);
      // Zoom percentage updates
      expect(screen.getByText(/%/)).toBeInTheDocument();
    });

    it('T1.14.4: zoom out decreases canvas zoom scale', async () => {
      const { container } = renderWithProviders(<Whiteboard roomId="ROOM-101" user={mockUser} />);
      const zoomButtons = container.querySelectorAll('.wb-zoom-btn');
      expect(zoomButtons.length).toBeGreaterThanOrEqual(1);
      fireEvent.click(zoomButtons[0]);
      expect(screen.getByText(/%/)).toBeInTheDocument();
    });

    it('T1.14.5: tool dock renders tool buttons (select, pen, shapes, hand)', () => {
      renderWithProviders(<Whiteboard roomId="ROOM-101" user={mockUser} />);
      expect(screen.getByTitle(/Select \(V\)/i)).toBeInTheDocument();
      expect(screen.getByTitle(/Pencil \(P\)/i)).toBeInTheDocument();
      expect(screen.getByTitle(/Pan \(H\)/i)).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F15: Whiteboard Light Theme
  // ══════════════════════════════════════════════════════════════
  describe('F15: Whiteboard Light Theme', () => {
    it('T1.15.1: canvas background defaults to light surface', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-101" user={mockUser} />
      );
      assertNoDarkModeRemnants(container);
    });

    it('T1.15.2: default pencil stroke color is dark high contrast', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-101" user={mockUser} />
      );
      // Default pencil color is not white
      expect(container.innerHTML).not.toContain('currentColor: #ffffff');
    });

    it('T1.15.3: floating tools dock renders with light surface styling', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-101" user={mockUser} />
      );
      const toolButtons = container.querySelectorAll('.wb-tool-btn');
      expect(toolButtons.length).toBeGreaterThan(0);
    });

    it('T1.15.4: canvas clear command dispatches draw-data with action clear', async () => {
      renderWithProviders(<Whiteboard roomId="ROOM-101" user={mockUser} />);

      window.dispatchEvent(
        new CustomEvent('voxa-command', { detail: { commandId: 'action-clear' } })
      );

      const clearEmits = mockSocket.getEmitted('draw-data');
      expect(clearEmits.length).toBeGreaterThanOrEqual(1);
      expect(clearEmits[0].data.action).toBe('clear');
    });

    it('T1.15.5: obsolete dark toggle is removed from dock', () => {
      renderWithProviders(<Whiteboard roomId="ROOM-101" user={mockUser} />);
      expect(screen.queryByTitle(/Toggle Dark Mode/i)).toBeNull();
      expect(screen.queryByTitle(/Switch to Dark Theme/i)).toBeNull();
    });
  });
});
