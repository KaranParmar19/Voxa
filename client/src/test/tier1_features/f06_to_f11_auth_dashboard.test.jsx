import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import Login from '../../pages/Login';
import Signup from '../../pages/Signup';
import Dashboard from '../../pages/Dashboard';
import * as apiModule from '../../services/api';

describe('Tier 1: Features F06 to F11 (Auth & Dashboard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ══════════════════════════════════════════════════════════════
  // F6: Auth Login View Redesign
  // ══════════════════════════════════════════════════════════════
  describe('F06: Auth Login View Redesign', () => {
    it('T1.06.1: renders login studio card with email and password inputs', () => {
      const { container } = renderWithProviders(<Login />, { route: '/login' });
      expect(container.querySelector('input[name="email"]')).toBeInTheDocument();
      expect(container.querySelector('input[name="password"]')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Step inside/i })).toBeInTheDocument();
      assertNoDarkModeRemnants(container);
    });

    it('T1.06.2: renders Google SSO button', () => {
      renderWithProviders(<Login />, { route: '/login' });
      const googleBtn = screen.getByRole('button', { name: /Continue with Google/i });
      expect(googleBtn).toBeInTheDocument();
    });

    it('T1.06.3: submits valid credentials and calls login API', async () => {
      const loginSpy = vi.spyOn(apiModule.authAPI, 'login').mockResolvedValue({
        data: { token: 'mock-jwt-token', user: { name: 'Alice', email: 'alice@voxa.dev' } },
      });

      const { container } = renderWithProviders(<Login />, { route: '/login' });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'alice@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'secret123', name: 'password' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Step inside/i }));

      await waitFor(() => {
        expect(loginSpy).toHaveBeenCalledWith({ email: 'alice@voxa.dev', password: 'secret123' });
      });
    });

    it('T1.06.4: displays error banner on failed login', async () => {
      vi.spyOn(apiModule.authAPI, 'login').mockRejectedValue({
        response: { data: { message: 'Invalid email or password' } },
      });

      const { container } = renderWithProviders(<Login />, { route: '/login' });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'wrong@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'badpwd', name: 'password' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Step inside/i }));

      await waitFor(() => {
        expect(screen.getByText(/Invalid email or password/i)).toBeInTheDocument();
      });
    });

    it('T1.06.5: renders "Back to home" link pointing to /', () => {
      renderWithProviders(<Login />, { route: '/login' });
      const backLink = screen.getByText(/Back to home/i).closest('a');
      expect(backLink).toBeInTheDocument();
      expect(backLink.getAttribute('href')).toBe('/');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F7: Auth Signup View Redesign
  // ══════════════════════════════════════════════════════════════
  describe('F07: Auth Signup View Redesign', () => {
    it('T1.07.1: renders studio signup card with all input fields', () => {
      const { container } = renderWithProviders(<Signup />, { route: '/signup' });
      expect(container.querySelector('input[name="name"]')).toBeInTheDocument();
      expect(container.querySelector('input[name="email"]')).toBeInTheDocument();
      expect(container.querySelector('input[name="password"]')).toBeInTheDocument();
      expect(container.querySelector('input[name="confirmPassword"]')).toBeInTheDocument();
      assertNoDarkModeRemnants(container);
    });

    it('T1.07.2: validates password match before submitting', async () => {
      const signupSpy = vi.spyOn(apiModule.authAPI, 'signup');
      const { container } = renderWithProviders(<Signup />, { route: '/signup' });

      fireEvent.change(container.querySelector('input[name="name"]'), {
        target: { value: 'Bob', name: 'name' },
      });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'bob@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'password123', name: 'password' },
      });
      fireEvent.change(container.querySelector('input[name="confirmPassword"]'), {
        target: { value: 'passwordXYZ', name: 'confirmPassword' },
      });

      fireEvent.click(screen.getByRole('button', { name: /Create workspace account/i }));

      await waitFor(() => {
        expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();
      });
      expect(signupSpy).not.toHaveBeenCalled();
    });

    it('T1.07.3: validates minimum password length (>= 6 chars)', async () => {
      const { container } = renderWithProviders(<Signup />, { route: '/signup' });
      fireEvent.change(container.querySelector('input[name="name"]'), {
        target: { value: 'Shorty', name: 'name' },
      });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'short@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: '12345', name: 'password' },
      });
      fireEvent.change(container.querySelector('input[name="confirmPassword"]'), {
        target: { value: '12345', name: 'confirmPassword' },
      });
      fireEvent.submit(container.querySelector('form'));

      await waitFor(() => {
        expect(screen.getByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
      });
    });

    it('T1.07.4: submits valid registration form and calls signup API', async () => {
      const signupSpy = vi.spyOn(apiModule.authAPI, 'signup').mockResolvedValue({
        data: { token: 'mock-signup-token', user: { name: 'Bob', email: 'bob@voxa.dev' } },
      });

      const { container } = renderWithProviders(<Signup />, { route: '/signup' });
      fireEvent.change(container.querySelector('input[name="name"]'), {
        target: { value: 'Bob Miller', name: 'name' },
      });
      fireEvent.change(container.querySelector('input[name="email"]'), {
        target: { value: 'bob@voxa.dev', name: 'email' },
      });
      fireEvent.change(container.querySelector('input[name="password"]'), {
        target: { value: 'secretBob123', name: 'password' },
      });
      fireEvent.change(container.querySelector('input[name="confirmPassword"]'), {
        target: { value: 'secretBob123', name: 'confirmPassword' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Create workspace account/i }));

      await waitFor(() => {
        expect(signupSpy).toHaveBeenCalledWith({
          name: 'Bob Miller',
          email: 'bob@voxa.dev',
          password: 'secretBob123',
        });
      });
    });

    it('T1.07.5: provides navigation link to Login page', () => {
      renderWithProviders(<Signup />, { route: '/signup' });
      const loginLink = screen.getByRole('link', { name: /Sign in/i });
      expect(loginLink).toBeInTheDocument();
      expect(loginLink.getAttribute('href')).toBe('/login');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F8: Dashboard Header & Lobby Status
  // ══════════════════════════════════════════════════════════════
  describe('F08: Dashboard Header & Lobby Status', () => {
    const mockUser = { name: 'Charlie Dave', email: 'charlie@voxa.dev' };

    it('T1.08.1: renders header with logo and STUDIO READY badge', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/STUDIO READY/i)).toBeInTheDocument();
      });
    });

    it('T1.08.2: personalizes greeting banner with user first name', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getAllByText(/Charlie/i).length).toBeGreaterThan(0);
      });
    });

    it('T1.08.3: toggles user profile menu on avatar click', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      // Find user profile trigger button
      const avatarBtn = await screen.findByText('C');
      fireEvent.click(avatarBtn.closest('button'));

      await waitFor(() => {
        expect(screen.getByText('charlie@voxa.dev')).toBeInTheDocument();
        expect(screen.getByText(/Sign out/i)).toBeInTheDocument();
      });
    });

    it('T1.08.4: closes profile menu when clicking outside', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const avatarBtn = await screen.findByText('C');
      fireEvent.click(avatarBtn.closest('button'));

      await waitFor(() => {
        expect(screen.getByText('charlie@voxa.dev')).toBeInTheDocument();
      });

      fireEvent.mouseDown(document.body);
      await waitFor(() => {
        expect(screen.queryByText('charlie@voxa.dev')).toBeNull();
      });
    });

    it('T1.08.5: calls sign-out and clears authentication token', async () => {
      localStorage.setItem('voxaToken', 'active-token');
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const avatarBtn = await screen.findByText('C');
      fireEvent.click(avatarBtn.closest('button'));

      const signoutBtn = await screen.findByText(/Sign out/i);
      fireEvent.click(signoutBtn);

      await waitFor(() => {
        expect(localStorage.getItem('voxaToken')).toBeNull();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F9: Dashboard Primary Action Cards
  // ══════════════════════════════════════════════════════════════
  describe('F09: Dashboard Primary Action Cards', () => {
    const mockUser = { name: 'Dan Developer', email: 'dan@voxa.dev' };

    it('T1.09.1: renders "Start a new room" action card with description', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/Start a new room\./i)).toBeInTheDocument();
        expect(screen.getByText(/Spin up a blank whiteboard/i)).toBeInTheDocument();
      });
    });

    it('T1.09.2: invokes createRoom API on Start Room button click', async () => {
      const createSpy = vi.spyOn(apiModule, 'createRoom').mockResolvedValue({ roomId: 'ROOM123' });

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const startBtn = await screen.findByText(/Open room/i);
      fireEvent.click(startBtn);

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalled();
      });
    });

    it('T1.09.3: renders "Join with Room Code" action card', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/Step into a team room\./i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/ENTER CODE/i)).toBeInTheDocument();
      });
    });

    it('T1.09.4: invokes joinRoom API on valid code submission', async () => {
      const joinSpy = vi.spyOn(apiModule, 'joinRoom').mockResolvedValue({ roomId: 'JOIN99' });

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const input = await screen.findByPlaceholderText(/ENTER CODE/i);
      fireEvent.change(input, { target: { value: 'join99' } });

      const joinBtn = screen.getByRole('button', { name: /Join room/i });
      fireEvent.click(joinBtn);

      await waitFor(() => {
        expect(joinSpy).toHaveBeenCalledWith('JOIN99');
      });
    });

    it('T1.09.5: converts room code input to uppercase automatically', async () => {
      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      const input = await screen.findByPlaceholderText(/ENTER CODE/i);
      fireEvent.change(input, { target: { value: 'abcdef' } });
      expect(input.value).toBe('ABCDEF');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F10: Dashboard Recent Rooms List
  // ══════════════════════════════════════════════════════════════
  describe('F10: Dashboard Recent Rooms List', () => {
    const mockUser = { _id: 'user-1', name: 'Alice', email: 'alice@voxa.dev' };
    const mockRooms = [
      {
        roomId: 'ALPHA1',
        host: { _id: 'user-1', name: 'Alice' },
        participants: [{ _id: 'user-1', name: 'Alice' }, { _id: 'user-2', name: 'Bob' }],
        updatedAt: new Date().toISOString(),
      },
      {
        roomId: 'BETA02',
        host: { _id: 'user-3', name: 'Carol' },
        participants: [{ _id: 'user-3', name: 'Carol' }],
        updatedAt: new Date().toISOString(),
      },
    ];

    it('T1.10.1: fetches and renders recent rooms from getMyRooms', async () => {
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(mockRooms);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/#ALPHA1/i)).toBeInTheDocument();
        expect(screen.getByText(/#BETA02/i)).toBeInTheDocument();
      });
    });

    it('T1.10.2: displays Host and Member badges correctly', async () => {
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(mockRooms);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText('HOST')).toBeInTheDocument();
        expect(screen.getByText('MEMBER')).toBeInTheDocument();
      });
    });

    it('T1.10.3: copies room code to clipboard on copy click', async () => {
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(mockRooms);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/#ALPHA1/i)).toBeInTheDocument();
      });

      const copyButtons = screen.getAllByTitle(/Copy room code/i);
      fireEvent.click(copyButtons[0]);

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ALPHA1');
    });

    it('T1.10.4: removes a room only after confirmation', async () => {
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(mockRooms);
      const deleteSpy = vi.spyOn(apiModule, 'deleteRoomApi').mockResolvedValue({ success: true });

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/#ALPHA1/i)).toBeInTheDocument();
      });

      const deleteButtons = screen.getAllByTitle(/Remove room/i);
      fireEvent.click(deleteButtons[0]);
      expect(deleteSpy).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(deleteSpy).not.toHaveBeenCalled();
      fireEvent.click(deleteButtons[0]);
      fireEvent.click(screen.getByRole('button', { name: 'Leave room' }));

      await waitFor(() => {
        expect(deleteSpy).toHaveBeenCalledWith('ALPHA1');
      });
    });

    it('T1.10.6: searches by participant and preserves results across layouts', async () => {
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(mockRooms);
      renderWithProviders(<Dashboard />, { route: '/dashboard', user: mockUser });
      const input = await screen.findByRole('textbox', { name: /search recent rooms/i });
      fireEvent.change(input, { target: { value: 'bob' } });
      fireEvent.click(screen.getByRole('button', { name: 'List view' }));
      expect(screen.getByText('#ALPHA1')).toBeInTheDocument();
      expect(screen.queryByText('#BETA02')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
      expect(screen.getByText('#BETA02')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Grid view' }));
    });

    it('T1.10.5: renders empty state when user has 0 rooms', async () => {
      vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue([]);

      renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/No rooms saved yet\./i)).toBeInTheDocument();
        expect(screen.getByText(/Open your first room/i)).toBeInTheDocument();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F11: Dashboard Clutter Removal
  // ══════════════════════════════════════════════════════════════
  describe('F11: Dashboard Clutter Removal', () => {
    const mockUser = { name: 'Alice', email: 'alice@voxa.dev' };

    it('T1.11.1: confirms rotated sticker note widget is removed from DOM', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(container.querySelector('.sticker-note')).toBeNull();
        expect(container.textContent).not.toContain('Sticky Note');
      });
    });

    it('T1.11.2: confirms ticking seconds clock widget is eliminated', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(container.querySelector('.ticking-clock')).toBeNull();
      });
    });

    it('T1.11.3: verifies clean 2-card action layout', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/Start a new room\./i)).toBeInTheDocument();
        expect(screen.getByText(/Step into a team room\./i)).toBeInTheDocument();
      });
    });

    it('T1.11.4: verifies dashboard light theme without dark mode remnants', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        expect(screen.getByText(/STUDIO READY/i)).toBeInTheDocument();
      });
      assertNoDarkModeRemnants(container);
    });

    it('T1.11.5: verifies clean lobby typography and semantic structure', async () => {
      const { container } = renderWithProviders(<Dashboard />, {
        route: '/dashboard',
        user: mockUser,
      });

      await waitFor(() => {
        const h1 = container.querySelector('h1');
        expect(h1).toBeInTheDocument();
        expect(h1.textContent).toContain('Good');
      });
    });
  });
});
