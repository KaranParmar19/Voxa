import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../components/Toast';
import Login from '../pages/Login';
import Signup from '../pages/Signup';
import Settings from '../pages/Settings';
import UserAvatar from '../components/UserAvatar';
import * as apiModule from '../services/api';
import {
  extractRoomCode,
  oauthErrorMessage,
  roomDestination,
  sanitizeNextPath,
} from '../utils/roomDestination';

function LocationProbe() {
  const { pathname, search } = useLocation();
  const { user, loading } = useAuth();
  return (
    <div>
      <span data-testid="loc">{pathname + search}</span>
      <span data-testid="user">{loading ? 'loading' : user ? user.email : 'anon'}</span>
    </div>
  );
}

describe('Frontend OAuth & API Wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, document.title, '/');
  });

  afterEach(() => {
    window.history.replaceState({}, document.title, '/');
    vi.restoreAllMocks();
  });

  describe('URL sanitization & asset helpers', () => {
    it('blocks open redirects and preserves valid Voxa room/invite destinations', () => {
      expect(sanitizeNextPath('https://evil.example/steal')).toBe('/dashboard');
      expect(sanitizeNextPath('//evil.example/steal')).toBe('/dashboard');
      expect(sanitizeNextPath('/\\evil')).toBe('/dashboard');
      expect(sanitizeNextPath('/room/ab12cd')).toBe('/room/AB12CD');
      expect(sanitizeNextPath('/join/ab12cd?invite=tok_123')).toBe('/join/AB12CD?invite=tok_123');
      expect(sanitizeNextPath('/settings')).toBe('/settings');
    });

    it('resolves roomDestination from ?room, ?invite, and ?next', () => {
      expect(roomDestination('?room=ab12cd')).toBe('/room/AB12CD');
      expect(roomDestination('?room=ab12cd&invite=secret')).toBe('/join/AB12CD?invite=secret');
      expect(roomDestination('?next=%2Froom%2Fxyz789')).toBe('/room/XYZ789');
      expect(roomDestination('?next=https%3A%2F%2Fevil.com')).toBe('/dashboard');
      expect(extractRoomCode('?next=%2Fjoin%2Fxyz789%3Finvite%3Dabc')).toBe('XYZ789');
    });

    it('builds Google OAuth start URL preserving from, next, room, and invite', () => {
      const url = apiModule.buildGoogleAuthUrl({
        from: 'signup',
        search: '?room=ab12cd&invite=tok1',
      });
      expect(url).toContain('/api/auth/google?');
      expect(url).toContain('from=signup');
      expect(url).toContain('room=AB12CD');
      expect(url).toContain('invite=tok1');
      expect(url).toContain(encodeURIComponent('/join/AB12CD?invite=tok1'));
    });

    it('resolves uploaded asset paths cleanly without breaking absolute or data URLs', () => {
      expect(apiModule.resolveAssetUrl('/uploads/pic.png')).toBe(`${apiModule.SERVER_URL}/uploads/pic.png`);
      expect(apiModule.resolveAssetUrl('https://lh3.googleusercontent.com/a/photo')).toBe(
        'https://lh3.googleusercontent.com/a/photo'
      );
      expect(apiModule.resolveAssetUrl('data:image/png;base64,abc')).toBe('data:image/png;base64,abc');
      expect(apiModule.resolveAssetUrl('')).toBe('');
    });

    it('maps backend oauth_error codes to actionable messages', () => {
      expect(oauthErrorMessage('access_denied')).toMatch(/canceled/i);
      expect(oauthErrorMessage('email_not_verified')).toMatch(/verify/i);
      expect(oauthErrorMessage('google_not_configured')).toMatch(/not configured/i);
      expect(oauthErrorMessage('invalid_state')).toMatch(/expired|verified/i);
    });
  });

  describe('AuthContext OAuth callback & 401 expiry', () => {
    it('exchanges one-time code, strips sensitive params from URL, loads /me, and navigates to next', async () => {
      window.history.replaceState({}, document.title, '/?code=one_time_abc&next=%2Froom%2FABC123');

      const exchangeSpy = vi.spyOn(apiModule.authAPI, 'exchangeCode').mockResolvedValue({
        data: {
          _id: 'u1',
          name: 'Google User',
          email: 'guser@voxa.dev',
          avatar: 'https://lh3.googleusercontent.com/a/avatar',
          hasPassword: false,
          googleLinked: true,
          token: 'fresh-jwt-token',
          next: '/room/ABC123',
        },
      });
      const getMeSpy = vi.spyOn(apiModule.authAPI, 'getMe').mockResolvedValue({
        data: {
          _id: 'u1',
          name: 'Google User',
          email: 'guser@voxa.dev',
          avatar: 'https://lh3.googleusercontent.com/a/avatar',
          hasPassword: false,
          googleLinked: true,
        },
      });

      render(
        <MemoryRouter initialEntries={['/?code=one_time_abc&next=%2Froom%2FABC123']}>
          <AuthProvider>
            <Routes>
              <Route path="*" element={<LocationProbe />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(exchangeSpy).toHaveBeenCalledWith({ code: 'one_time_abc' });
        expect(getMeSpy).toHaveBeenCalled();
        expect(screen.getByTestId('user').textContent).toBe('guser@voxa.dev');
        expect(screen.getByTestId('loc').textContent).toBe('/room/ABC123');
      });

      expect(localStorage.getItem('voxaToken')).toBe('fresh-jwt-token');
      expect(window.location.search).toBe('');
    });

    it('deduplicates one-time code exchange under React StrictMode and does not replay after navigating to /dashboard', async () => {
      window.history.replaceState({}, document.title, '/?code=strict_once_999&next=%2Fdashboard');

      let calls = 0;
      const exchangeSpy = vi.spyOn(apiModule.authAPI, 'exchangeCode').mockImplementation(async () => {
        calls += 1;
        if (calls > 1) {
          throw new Error('401 Invalid or expired auth code');
        }
        return {
          data: {
            _id: 'u-strict',
            name: 'Strict Tester',
            email: 'strict@voxa.dev',
            hasPassword: false,
            googleLinked: true,
            token: 'strict-jwt-token',
            next: '/dashboard',
          },
        };
      });
      vi.spyOn(apiModule.authAPI, 'getMe').mockResolvedValue({
        data: {
          _id: 'u-strict',
          name: 'Strict Tester',
          email: 'strict@voxa.dev',
          hasPassword: false,
          googleLinked: true,
        },
      });

      render(
        <React.StrictMode>
          <MemoryRouter initialEntries={['/?code=strict_once_999&next=%2Fdashboard']}>
            <AuthProvider>
              <Routes>
                <Route path="*" element={<LocationProbe />} />
              </Routes>
            </AuthProvider>
          </MemoryRouter>
        </React.StrictMode>
      );

      await waitFor(() => {
        expect(screen.getByTestId('user').textContent).toBe('strict@voxa.dev');
        expect(screen.getByTestId('loc').textContent).toBe('/dashboard');
      });

      expect(exchangeSpy).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('voxaToken')).toBe('strict-jwt-token');
    });

    it('redirects to login with oauth_error when code exchange fails', async () => {
      window.history.replaceState({}, document.title, '/?code=expired_code');
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(apiModule.authAPI, 'exchangeCode').mockRejectedValue(new Error('Expired'));

      render(
        <MemoryRouter initialEntries={['/?code=expired_code']}>
          <AuthProvider>
            <Routes>
              <Route path="*" element={<LocationProbe />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('user').textContent).toBe('anon');
        expect(screen.getByTestId('loc').textContent).toBe('/login?oauth_error=code_exchange_failed');
      });
      expect(window.location.search).toBe('');
    });

    it('clears user state when AUTH_EXPIRED_EVENT fires', async () => {
      localStorage.setItem('voxaToken', 'valid-token');
      vi.spyOn(apiModule.authAPI, 'getMe').mockResolvedValue({
        data: { _id: 'u2', name: 'Asha', email: 'asha@voxa.dev' },
      });

      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <Routes>
              <Route path="*" element={<LocationProbe />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('user').textContent).toBe('asha@voxa.dev');
      });

      act(() => {
        window.dispatchEvent(new CustomEvent(apiModule.AUTH_EXPIRED_EVENT));
      });

      await waitFor(() => {
        expect(screen.getByTestId('user').textContent).toBe('anon');
      });
    });
  });

  describe('Login, Signup, Settings, and UserAvatar Google OAuth UX', () => {
    it('shows readable error banner for ?oauth_error=access_denied on Login and disables Google if provider is off', async () => {
      vi.spyOn(apiModule.authAPI, 'getProviders').mockResolvedValue({
        data: { google: false, googleTokenAuth: false },
      });

      render(
        <MemoryRouter initialEntries={['/login?oauth_error=access_denied&room=ABC123']}>
          <AuthProvider>
            <ToastProvider>
              <Routes>
                <Route path="/login" element={<Login />} />
              </Routes>
            </ToastProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      expect(screen.getByRole('alert')).toHaveTextContent(/Google sign-in was canceled/i);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeDisabled();
      });

      const signupLink = screen.getByRole('link', { name: /Create an account/i });
      expect(signupLink.getAttribute('href')).toBe('/signup?room=ABC123');
    });

    it('shows Google OAuth error state on Signup as well', async () => {
      vi.spyOn(apiModule.authAPI, 'getProviders').mockResolvedValue({
        data: { google: true, googleTokenAuth: true },
      });

      render(
        <MemoryRouter initialEntries={['/signup?oauth_error=email_not_verified']}>
          <AuthProvider>
            <ToastProvider>
              <Routes>
                <Route path="/signup" element={<Signup />} />
              </Routes>
            </ToastProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      expect(screen.getByRole('alert')).toHaveTextContent(/Verify your Google account email/i);
    });

    it('displays Google sign-in method and no-local-password note in Settings', async () => {
      localStorage.setItem('voxaToken', 'tok');
      vi.spyOn(apiModule.authAPI, 'getMe').mockResolvedValue({
        data: {
          _id: 'u-google',
          name: 'Priya Sharma',
          email: 'priya@gmail.com',
          avatar: 'https://lh3.googleusercontent.com/a/priya',
          googleLinked: true,
          hasPassword: false,
        },
      });

      render(
        <MemoryRouter initialEntries={['/settings']}>
          <AuthProvider>
            <ToastProvider>
              <Routes>
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </ToastProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Google sign-in/i)).toBeInTheDocument();
        expect(screen.getByText(/no local Voxa password/i)).toBeInTheDocument();
      });
    });

    it('renders Turnstile widget on Login when backend advertises turnstile enabled and submits token', async () => {
      let capturedCallback = null;
      window.turnstile = {
        render: vi.fn((_el, opts) => {
          capturedCallback = opts.callback;
          return 'widget-1';
        }),
        reset: vi.fn(),
        remove: vi.fn(),
      };

      vi.spyOn(apiModule.authAPI, 'getProviders').mockResolvedValue({
        data: {
          google: true,
          googleTokenAuth: true,
          turnstile: { enabled: true, siteKey: '0x4AAAA_TEST_SITEKEY' },
        },
      });
      const loginSpy = vi.spyOn(apiModule.authAPI, 'login').mockResolvedValue({
        data: { _id: 'u1', name: 'Test', email: 'test@voxa.dev', token: 'tok-123' },
      });

      render(
        <MemoryRouter initialEntries={['/login']}>
          <AuthProvider>
            <ToastProvider>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/dashboard" element={<div>Dashboard</div>} />
              </Routes>
            </ToastProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('turnstile-login')).toBeInTheDocument();
        expect(window.turnstile.render).toHaveBeenCalled();
      });

      fireEvent.change(screen.getByLabelText(/Work email/i), { target: { value: 'test@voxa.dev' } });
      fireEvent.change(screen.getByLabelText(/^02 Password/i), { target: { value: 'secret123' } });

      // Submitting before Turnstile completes should show error and NOT call API
      fireEvent.click(screen.getByRole('button', { name: /Step inside/i }));
      expect(screen.getByRole('alert')).toHaveTextContent(/verification check/i);
      expect(loginSpy).not.toHaveBeenCalled();

      // Completing Turnstile passes cf-turnstile-response to backend
      act(() => {
        capturedCallback?.('fresh-turnstile-token');
      });
      fireEvent.click(screen.getByRole('button', { name: /Step inside/i }));

      await waitFor(() => {
        expect(loginSpy).toHaveBeenCalledWith({
          email: 'test@voxa.dev',
          password: 'secret123',
          'cf-turnstile-response': 'fresh-turnstile-token',
        });
      });

      delete window.turnstile;
    });

    it('UserAvatar uses no-referrer for Google avatars and falls back to initial on image error', () => {
      const { container } = render(
        <UserAvatar
          avatar="https://lh3.googleusercontent.com/a/broken"
          name="Komal"
          email="komal@example.com"
        />
      );
      const img = container.querySelector('img');
      expect(img).toBeInTheDocument();
      expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');

      fireEvent.error(img);
      expect(container.querySelector('img')).toBeNull();
      expect(container.textContent).toBe('K');
    });
  });
});
