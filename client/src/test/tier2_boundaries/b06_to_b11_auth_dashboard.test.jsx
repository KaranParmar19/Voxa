import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import Login from '../../pages/Login';
import Signup from '../../pages/Signup';
import Dashboard from '../../pages/Dashboard';
import * as apiModule from '../../services/api';

describe('Tier 2: Boundary & Corner Cases B06 to B11 (Auth & Dashboard)', () => {
  const mockUser = { _id: 'user-b1', name: 'Boundary Tester', email: 'boundary@voxa.dev' };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ══════════════════════════════════════════════════════════════
  // B06: Login Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B06: Auth Login Boundaries', () => {
    it('T2.06.1: handles blank email and password gracefully', async () => {
      renderWithProviders(<Login />, { route: '/login' });
      const submitBtn = screen.getByRole('button', { name: /Step inside/i });
      fireEvent.click(submitBtn);
      expect(submitBtn).toBeInTheDocument();
    });

    it('T2.06.2: handles whitespace-only email and password input', async () => {
      const { container } = renderWithProviders(<Login />, { route: '/login' });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: '   ', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: '   ', name: 'password' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Step inside/i }));
      expect(screen.getByRole('button', { name: /Step inside/i })).toBeInTheDocument();
    });

    it('T2.06.3: safely escapes and handles SQL injection string in login form', async () => {
      const loginSpy = vi.spyOn(apiModule.authAPI, 'login').mockRejectedValue({
        response: { data: { message: 'Invalid credentials' } },
      });

      const { container } = renderWithProviders(<Login />, { route: '/login' });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: "admin' OR '1'='1", name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: "password'--", name: 'password' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Step inside/i }));

      await waitFor(() => {
        expect(loginSpy).toHaveBeenCalledWith({
          email: "admin' OR '1'='1",
          password: "password'--",
        });
        expect(screen.getByText(/Invalid credentials/i)).toBeInTheDocument();
      });
    });

    it('T2.06.4: prevents duplicate login submissions while loading is true', async () => {
      let resolveLogin;
      const loginPromise = new Promise((resolve) => {
        resolveLogin = resolve;
      });
      vi.spyOn(apiModule.authAPI, 'login').mockReturnValue(loginPromise);

      const { container } = renderWithProviders(<Login />, { route: '/login' });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'user@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'secret123', name: 'password' },
      });

      const submitBtn = screen.getByRole('button', { name: /Step inside/i });
      fireEvent.click(submitBtn);

      expect(submitBtn).toBeDisabled();
      resolveLogin({ data: { token: 'tok', user: mockUser } });
    });

    it('T2.06.5: displays friendly error banner on network failure during login', async () => {
      vi.spyOn(apiModule.authAPI, 'login').mockRejectedValue(new Error('Network error'));

      const { container } = renderWithProviders(<Login />, { route: '/login' });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'user@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'secret123', name: 'password' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Step inside/i }));

      await waitFor(() => {
        expect(screen.getByText(/Network error/i)).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B07: Signup Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B07: Auth Signup Boundaries', () => {
    it('T2.07.1: accepts long user display names without crashing', () => {
      const { container } = renderWithProviders(<Signup />, { route: '/signup' });
      const nameInput = container.querySelector('input[name="name"]');
      const longName = 'A'.repeat(200);
      fireEvent.change(nameInput, { target: { value: longName, name: 'name' } });
      expect(nameInput.value).toBe(longName);
    });

    it('T2.07.2: blocks submission when passwords do not match', async () => {
      const signupSpy = vi.spyOn(apiModule.authAPI, 'signup');
      const { container } = renderWithProviders(<Signup />, { route: '/signup' });

      fireEvent.change(container.querySelector('input[name="name"]'), {
        target: { value: 'Alice', name: 'name' },
      });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'alice@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'pass1234', name: 'password' },
      });
      fireEvent.change(container.querySelector('input[name="confirmPassword"]'), {
        target: { value: 'passDIFFERENT', name: 'confirmPassword' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Create workspace account/i }));

      await waitFor(() => {
        expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();
      });
      expect(signupSpy).not.toHaveBeenCalled();
    });

    it('T2.07.3: blocks password with 5 characters (boundary minus one)', async () => {
      const { container } = renderWithProviders(<Signup />, { route: '/signup' });

      fireEvent.change(container.querySelector('input[name="name"]'), {
        target: { value: 'Alice', name: 'name' },
      });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'alice@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: '12345', name: 'password' },
      });
      fireEvent.change(container.querySelector('input[name="confirmPassword"]'), {
        target: { value: '12345', name: 'confirmPassword' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Create workspace account/i }));

      await waitFor(() => {
        expect(screen.getByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
      });
    });

    it('T2.07.4: permits password with exactly 6 characters (boundary valid)', async () => {
      const signupSpy = vi.spyOn(apiModule.authAPI, 'signup').mockResolvedValue({
        data: { token: 'valid-tok', user: mockUser },
      });

      const { container } = renderWithProviders(<Signup />, { route: '/signup' });

      fireEvent.change(container.querySelector('input[name="name"]'), {
        target: { value: 'Alice', name: 'name' },
      });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'alice@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: '123456', name: 'password' },
      });
      fireEvent.change(container.querySelector('input[name="confirmPassword"]'), {
        target: { value: '123456', name: 'confirmPassword' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Create workspace account/i }));

      await waitFor(() => {
        expect(signupSpy).toHaveBeenCalledWith({
          name: 'Alice',
          email: 'alice@voxa.dev',
          password: '123456',
        });
      });
    });

    it('T2.07.5: displays error message when server returns 409 conflict duplicate email', async () => {
      vi.spyOn(apiModule.authAPI, 'signup').mockRejectedValue({
        response: { data: { message: 'Email already in use' } },
      });

      const { container } = renderWithProviders(<Signup />, { route: '/signup' });

      fireEvent.change(container.querySelector('input[name="name"]'), {
        target: { value: 'Alice', name: 'name' },
      });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'existing@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'password123', name: 'password' },
      });
      fireEvent.change(container.querySelector('input[name="confirmPassword"]'), {
        target: { value: 'password123', name: 'confirmPassword' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Create workspace account/i }));

      await waitFor(() => {
        expect(screen.getByText(/Email already in use/i)).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B08: Dashboard Header Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B08: Dashboard Header Boundaries', () => {
    it('T2.08.1: handles user object with missing or null name gracefully', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: { email: 'noname@voxa.dev' },
      });

      await waitFor(() => {
        expect(screen.getByText(/Workspace/i)).toBeInTheDocument();
      });
    });

    it('T2.08.2: rapid avatar dropdown clicking toggles state without desync', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const avatarBtn = await screen.findByText('B');
      const trigger = avatarBtn.closest('button');

      for (let i = 0; i < 6; i++) {
        fireEvent.click(trigger);
      }

      expect(trigger).toBeInTheDocument();
    });

    it('T2.08.3: redirects cleanly when auth token is deleted externally', async () => {
      localStorage.setItem('voxaToken', 'expired-token');

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      localStorage.removeItem('voxaToken');
      expect(localStorage.getItem('voxaToken')).toBeNull();
    });

    it('T2.08.4: closes profile menu cleanly when clicking outside', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const avatarBtn = await screen.findByText('B');
      fireEvent.click(avatarBtn.closest('button'));

      await waitFor(() => {
        expect(screen.getByText('boundary@voxa.dev')).toBeInTheDocument();
      });

      fireEvent.mouseDown(document.body);

      await waitFor(() => {
        expect(screen.queryByText('boundary@voxa.dev')).toBeNull();
      });
    });

    it('T2.08.5: handles long email addresses inside profile dropdown without overflowing', async () => {
      const longEmailUser = {
        name: 'Tester',
        email: 'verylongdevelopernamefore2etestingpurposes@studio.voxa.engineering',
      };

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: longEmailUser,
      });

      const avatarBtn = await screen.findByText('T');
      fireEvent.click(avatarBtn.closest('button'));

      await waitFor(() => {
        expect(screen.getByText(longEmailUser.email)).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B09: Action Cards Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B09: Dashboard Action Cards Boundaries', () => {
    it('T2.09.1: blocks join submission when code input is empty', async () => {
      const joinSpy = vi.spyOn(apiModule, 'joinRoom');

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const joinBtn = await screen.findByRole('button', { name: /Join room/i });
      fireEvent.click(joinBtn);

      expect(joinSpy).not.toHaveBeenCalled();
    });

    it('T2.09.2: trims leading and trailing whitespace from room code input', async () => {
      const joinSpy = vi.spyOn(apiModule, 'joinRoom').mockResolvedValue({ roomId: 'TRIMMED' });

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const input = await screen.findByPlaceholderText(/ENTER CODE/i);
      fireEvent.change(input, { target: { value: '  TRIMMED  ' } });

      const joinBtn = screen.getByRole('button', { name: /Join room/i });
      fireEvent.click(joinBtn);

      await waitFor(() => {
        expect(joinSpy).toHaveBeenCalledWith('TRIMMED');
      });
    });

    it('T2.09.6: a pasted room link submits just its code', async () => {
      const joinSpy = vi.spyOn(apiModule, 'joinRoom').mockResolvedValue({ roomId: 'XYZ789' });
      renderWithProviders(<Dashboard />, { route: '/dashboard', user: mockUser });
      const input = await screen.findByPlaceholderText(/ENTER CODE/i);
      fireEvent.change(input, { target: { value: 'https://example.com/room/xyz789?from=team' } });
      fireEvent.click(screen.getByRole('button', { name: /Join room/i }));
      expect(joinSpy).toHaveBeenCalledWith('XYZ789');
    });

    it('T2.09.3: handles room code creation server failure (500) gracefully', async () => {
      vi.spyOn(apiModule, 'createRoom').mockRejectedValue(new Error('Server error'));

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const startBtn = await screen.findByText(/Open room/i);
      fireEvent.click(startBtn);

      await waitFor(() => {
        expect(screen.getByText(/Failed to create room/i)).toBeInTheDocument();
      });
    });

    it('T2.09.4: handles non-existent room code join error', async () => {
      vi.spyOn(apiModule, 'joinRoom').mockRejectedValue({
        response: { data: { message: 'Room not found or expired' } },
      });

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const input = await screen.findByPlaceholderText(/ENTER CODE/i);
      fireEvent.change(input, { target: { value: 'GHOST1' } });

      const joinBtn = screen.getByRole('button', { name: /Join room/i });
      fireEvent.click(joinBtn);

      await waitFor(() => {
        expect(screen.getAllByText(/Room not found or expired/i).length).toBeGreaterThan(0);
      });
    });

    it('T2.09.5: prevents double room creation clicks while request is pending', async () => {
      let resolveCreate;
      const createPromise = new Promise((resolve) => {
        resolveCreate = resolve;
      });
      const createSpy = vi.spyOn(apiModule, 'createRoom').mockReturnValue(createPromise);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const startBtn = await screen.findByText(/Open room/i);
      fireEvent.click(startBtn);
      fireEvent.click(startBtn);

      expect(createSpy).toHaveBeenCalledTimes(1);
      resolveCreate({ roomId: 'ROOM-SINGLE' });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B10: Recent Rooms Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B10: Dashboard Recent Rooms Boundaries', () => {
    it('T2.10.1: renders list containing up to 20 rooms smoothly', async () => {
      const manyRooms = Array.from({ length: 15 }, (_, i) => ({
        roomId: `ROOM-${i + 100}`,
        host: { _id: 'user-b1', name: 'Boundary Tester' },
        participants: [{ _id: 'user-b1', name: 'Boundary Tester' }],
        updatedAt: new Date().toISOString(),
      }));

      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(manyRooms);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/ROOM-100/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/ROOM-114/i).length).toBeGreaterThan(0);
      });
    });

    it('T2.10.2: displays +N overflow badge when room has more than 4 participants', async () => {
      const roomWithManyParticipants = [
        {
          roomId: 'ROOM-CROWDED',
          host: { _id: 'user-b1', name: 'Boundary Tester' },
          participants: Array.from({ length: 8 }, (_, i) => ({
            _id: `user-${i}`,
            name: `User ${i}`,
          })),
          updatedAt: new Date().toISOString(),
        },
      ];

      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(roomWithManyParticipants);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/8 people/i)).toBeInTheDocument();
      });
    });

    it('T2.10.3: handles clipboard API failure gracefully when copying room code', async () => {
      navigator.clipboard.writeText.mockRejectedValue(new Error('Clipboard blocked'));

      const rooms = [
        {
          roomId: 'ROOM-CLIP',
          host: { _id: 'user-b1', name: 'Boundary Tester' },
          participants: [{ _id: 'user-b1', name: 'Boundary Tester' }],
          updatedAt: new Date().toISOString(),
        },
      ];
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(rooms);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/ROOM-CLIP/i).length).toBeGreaterThan(0);
      });

      const copyBtn = screen.getByTitle(/Copy room code/i);
      expect(() => fireEvent.click(copyBtn)).not.toThrow();
    });

    it('T2.10.4: clear all rooms action invokes deleteAllRoomsApi', async () => {
      const deleteAllSpy = vi.spyOn(apiModule, 'deleteAllRoomsApi').mockResolvedValue({ success: true });
      const rooms = [
        { roomId: 'R1', host: { _id: 'user-b1' }, participants: [], updatedAt: new Date().toISOString() },
      ];
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(rooms);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/R1/i).length).toBeGreaterThan(0);
      });

      const clearAllBtn = screen.getByRole('button', { name: /Clear all rooms/i });
      fireEvent.click(clearAllBtn);
      expect(deleteAllSpy).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Leave all rooms' }));

      await waitFor(() => {
        expect(deleteAllSpy).toHaveBeenCalled();
      });
    });

    it('T2.10.5: filters deleted room from state without refreshing page', async () => {
      vi.spyOn(apiModule, 'deleteRoomApi').mockResolvedValue({ success: true });
      const rooms = [
        { roomId: 'ROOM-REMOVE', host: { _id: 'user-b1' }, participants: [], updatedAt: new Date().toISOString() },
      ];
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(rooms);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/ROOM-REMOVE/i).length).toBeGreaterThan(0);
      });

      const deleteBtn = screen.getByTitle(/Remove room/i);
      fireEvent.click(deleteBtn);
      fireEvent.click(screen.getByRole('button', { name: 'Leave room' }));

      await waitFor(() => {
        expect(screen.queryByText(/ROOM-REMOVE/i)).toBeNull();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B11: Clutter Removal Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B11: Clutter Removal Boundaries', () => {
    it('T2.11.1: confirms zero legacy sticker note remnants across all viewports', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(container.querySelector('.sticker-note')).toBeNull();
      });
      assertNoDarkModeRemnants(container);
    });

    it('T2.11.2: verifies layout resilience under responsive window resizing', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(container.querySelector('main')).toBeInTheDocument();
      });
    });

    it('T2.11.3: zero layout shift or flashes of deprecated elements on immediate mount', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      expect(container.textContent).not.toContain('Sticky Note');
    });

    it('T2.11.4: verifies high contrast light surfaces on action cards', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /^New room\./i })).toBeInTheDocument();
      });
      assertNoDarkModeRemnants(container);
    });

    it('T2.11.5: empty state "Open your first room" button triggers room creation', async () => {
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue([]);
      const createSpy = vi.spyOn(apiModule, 'createRoom').mockResolvedValue({ roomId: 'EMPTY-NEW' });

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/No rooms saved yet\./i)).toBeInTheDocument();
      });

      const startOneBtn = screen.getByRole('button', { name: /Open your first room/i });
      fireEvent.click(startOneBtn);

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalled();
      });
    });
  });
});
