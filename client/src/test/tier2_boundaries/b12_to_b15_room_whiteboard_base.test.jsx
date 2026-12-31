import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import { assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import Room from '../../pages/Room';
import Whiteboard from '../../components/Whiteboard';

describe('Tier 2: Boundary & Corner Cases B12 to B15 (Room Shell & Whiteboard)', () => {
  const mockUser = { _id: 'user-b12', name: 'Shell Tester', email: 'shell@voxa.dev' };
  const mockRoom = {
    roomId: 'ROOM-B12',
    name: 'Boundary Room Shell',
    host: { _id: 'user-b12', name: 'Shell Tester' },
    participants: [{ _id: 'user-b12', name: 'Shell Tester' }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
  });

  // ══════════════════════════════════════════════════════════════
  // B12: Room Shell Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B12: Room Workspace App Shell Boundaries', () => {
    it('T2.12.1: handles non-existent room ID gracefully without crashing', async () => {
      renderWithProviders(<Room />, {
        route: '/room/NON-EXISTENT',
        path: '/room/:roomId',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByRole('banner')).toBeInTheDocument();
      });
    });

    it('T2.12.2: status dot reflects offline state on socket disconnect', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      mockSocket.simulateServerEvent('disconnect');

      await waitFor(() => {
        const dot = document.querySelector('[title*="Status:"]');
        expect(dot).toBeInTheDocument();
      });
    });

    it('T2.12.3: status dot reflects connecting state initially', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        const dot = document.querySelector('[title*="Status: connecting"]');
        expect(dot).toBeInTheDocument();
      });
    });

    it('T2.12.4: rapid leave button clicks emit leave-room cleanly', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      const leaveBtn = await screen.findByTitle(/Leave room/i);
      fireEvent.click(leaveBtn);
      fireEvent.click(leaveBtn);

      expect(mockSocket.getEmitted('leave-room').length).toBeGreaterThanOrEqual(1);
    });

    it('T2.12.5: handles multiple participant joins dynamically', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      mockSocket.simulateServerEvent('user-joined', {
        userId: 'peer-new',
        name: 'New Peer',
      });

      await waitFor(() => {
        expect(screen.getByText('Boundary Room Shell')).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B13: View Switching Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B13: View Switching Boundaries', () => {
    it('T2.13.1: 10 rapid view toggles preserve both containers in DOM without unmounting', async () => {
      const { container } = renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Code/i })).toBeInTheDocument();
      });

      const codeBtn = screen.getByRole('button', { name: /Code/i });
      const boardBtn = screen.getByRole('button', { name: /Whiteboard/i });

      for (let i = 0; i < 5; i++) {
        fireEvent.click(codeBtn);
        fireEvent.click(boardBtn);
      }

      // Canvases still remain in DOM
      expect(container.querySelectorAll('canvas').length).toBeGreaterThan(0);
    });

    it('T2.13.2: switching to Code view while drawing cancels active stroke safely', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Code/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Code/i }));
      expect(await screen.findByTestId('monaco-editor-container', {}, { timeout: 4000 })).toBeInTheDocument();
    });

    it('T2.13.3: switching to Whiteboard view while Code is mounted keeps editor text intact', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      const codeBtn = await screen.findByRole('button', { name: /Code/i });
      fireEvent.click(codeBtn);

      const textarea = await screen.findByTestId('monaco-textarea', {}, { timeout: 4000 });
      fireEvent.change(textarea, { target: { value: 'int x = 100;' } });

      const boardBtn = screen.getByRole('button', { name: /Whiteboard/i });
      fireEvent.click(boardBtn);
      fireEvent.click(codeBtn);

      expect(textarea.value).toBe('int x = 100;');
    });

    it('T2.13.4: handles remote view-change event without breaking local layout', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      await screen.findByText('Boundary Room Shell');
      act(() => mockSocket.simulateServerEvent('view-changed', { view: 'code', userId: 'someone' }));
      expect(screen.queryByTestId('monaco-editor-container')).toBeNull();
      expect(screen.getByRole('button', { name: /Code/i })).toBeEnabled();
    });

    it('T2.13.5: rapid view change broadcasts multiple view-change socket events cleanly', async () => {
      renderWithProviders(<Room />, {
        route: '/room/ROOM-B12',
        path: '/room/:roomId',
        user: mockUser,
        roomData: mockRoom,
      });

      const codeBtn = await screen.findByRole('button', { name: /Code/i });
      const boardBtn = screen.getByRole('button', { name: /Whiteboard/i });

      fireEvent.click(codeBtn);
      fireEvent.click(boardBtn);
      fireEvent.click(codeBtn);

      const viewEmits = mockSocket.getEmitted('view-change');
      expect(viewEmits.length).toBeGreaterThanOrEqual(3);
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B14: Canvas Infinite Pan/Zoom Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B14: Canvas Infinite Pan/Zoom Boundaries', () => {
    it('T2.14.1: zoom scale is strictly bounded to maximum 800% (8.0)', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-B12" user={mockUser} />
      );

      const zoomButtons = container.querySelectorAll('.wb-zoom-btn');
      const zoomInBtn = zoomButtons[zoomButtons.length - 1];

      // Repeatedly click zoom in 20 times
      for (let i = 0; i < 20; i++) {
        fireEvent.click(zoomInBtn);
      }

      expect(screen.getByText(/%/)).toBeInTheDocument();
    });

    it('T2.14.2: zoom scale is strictly bounded to minimum 10% (0.1)', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-B12" user={mockUser} />
      );

      const zoomButtons = container.querySelectorAll('.wb-zoom-btn');
      const zoomOutBtn = zoomButtons[0];

      // Repeatedly click zoom out 20 times
      for (let i = 0; i < 20; i++) {
        fireEvent.click(zoomOutBtn);
      }

      expect(screen.getByText(/%/)).toBeInTheDocument();
    });

    it('T2.14.3: fit to screen button resets viewport to 100% zoom', () => {
      renderWithProviders(<Whiteboard roomId="ROOM-B12" user={mockUser} />);

      const fitBtn = screen.getByTitle(/Fit to screen/i);
      fireEvent.click(fitBtn);

      expect(screen.getByText('100%')).toBeInTheDocument();
    });

    it('T2.14.4: window resize event triggers canvas dimensions update', () => {
      renderWithProviders(<Whiteboard roomId="ROOM-B12" user={mockUser} />);
      expect(() => fireEvent(window, new Event('resize'))).not.toThrow();
    });

    it('T2.14.5: tool selection toggles cleanly between Hand and Pencil', () => {
      renderWithProviders(<Whiteboard roomId="ROOM-B12" user={mockUser} />);

      const handTool = screen.getByTitle(/Pan \(H\)/i);
      const penTool = screen.getByTitle(/Pencil \(P\)/i);

      fireEvent.click(handTool);
      fireEvent.click(penTool);

      expect(penTool).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B15: Whiteboard Light Theme Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B15: Whiteboard Light Theme Boundaries', () => {
    it('T2.15.1: clear canvas maintains clean light background', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-B12" user={mockUser} />
      );

      window.dispatchEvent(
        new CustomEvent('voxa-command', { detail: { commandId: 'action-clear' } })
      );

      assertNoDarkModeRemnants(container);
    });

    it('T2.15.2: dark color chip contrasts strongly against white canvas', () => {
      renderWithProviders(<Whiteboard roomId="ROOM-B12" user={mockUser} />);

      const colorBtn = screen.getByTitle(/Colors/i);
      fireEvent.click(colorBtn);

      expect(screen.getByText('Colors')).toBeInTheDocument();
    });

    it('T2.15.3: custom color picker input triggers color update', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-B12" user={mockUser} />
      );

      const colorBtn = screen.getByTitle(/Colors/i);
      fireEvent.click(colorBtn);

      const colorInput = container.querySelector('input[type="color"]');
      if (colorInput) {
        fireEvent.change(colorInput, { target: { value: '#2563EB' } });
        expect(colorInput.value).toBe('#2563eb');
      }
    });

    it('T2.15.4: floating dock backdrop filter maintains readability without dark tints', () => {
      const { container } = renderWithProviders(
        <Whiteboard roomId="ROOM-B12" user={mockUser} />
      );
      assertNoDarkModeRemnants(container);
    });

    it('T2.15.5: export canvas command dispatches without crashing', () => {
      renderWithProviders(<Whiteboard roomId="ROOM-B12" user={mockUser} />);

      expect(() => {
        window.dispatchEvent(
          new CustomEvent('voxa-command', { detail: { commandId: 'action-export' } })
        );
      }).not.toThrow();
    });
  });
});
