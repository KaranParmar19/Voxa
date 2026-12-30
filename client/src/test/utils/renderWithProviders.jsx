import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { ToastProvider } from '../../components/Toast';
import { vi } from 'vitest';
import * as apiModule from '../../services/api';

export const renderWithProviders = (
  ui,
  {
    route = '/',
    path = '*',
    user = null,
    token = null,
    roomData = null,
    roomsList = null,
    messages = [],
  } = {}
) => {
  const activeToken = token || (user ? 'mock-active-jwt-token' : null);
  if (activeToken) {
    localStorage.setItem('voxaToken', activeToken);
  } else {
    localStorage.removeItem('voxaToken');
  }

  // Always update getMe spy with current test's user
  if (user) {
    vi.spyOn(apiModule.authAPI, 'getMe').mockResolvedValue({ data: user });
  } else {
    vi.spyOn(apiModule.authAPI, 'getMe').mockRejectedValue({
      response: { status: 401, data: { message: 'Unauthorized' } },
    });
  }

  if (!vi.isMockFunction(apiModule.authAPI.getProviders)) {
    vi.spyOn(apiModule.authAPI, 'getProviders').mockResolvedValue({
      data: { google: true, googleTokenAuth: true },
    });
  }

  // Preserve test-defined spies; only provide default fallback mocks if not already mocked
  if (roomsList !== null) {
    vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue(roomsList);
  } else if (!vi.isMockFunction(apiModule.getMyRooms)) {
    vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue([]);
  }

  if (roomData !== null) {
    vi.spyOn(apiModule, 'getRoom').mockResolvedValue(roomData);
  } else if (!vi.isMockFunction(apiModule.getRoom)) {
    vi.spyOn(apiModule, 'getRoom').mockResolvedValue({
      roomId: 'ROOM-101',
      name: 'Sprint Planning Room',
      host: { name: 'Host' },
      participants: [],
    });
  }

  if (!vi.isMockFunction(apiModule.createRoom)) {
    vi.spyOn(apiModule, 'createRoom').mockResolvedValue({ roomId: 'NEW-ROOM-123', name: 'New Studio Room' });
  }

  if (!vi.isMockFunction(apiModule.joinRoom)) {
    vi.spyOn(apiModule, 'joinRoom').mockResolvedValue({ roomId: 'JOIN-ROOM-123', name: 'Joined Room' });
  }

  if (!vi.isMockFunction(apiModule.deleteRoomApi)) {
    vi.spyOn(apiModule, 'deleteRoomApi').mockResolvedValue({ success: true });
  }

  if (!vi.isMockFunction(apiModule.deleteAllRoomsApi)) {
    vi.spyOn(apiModule, 'deleteAllRoomsApi').mockResolvedValue({ success: true });
  }

  vi.spyOn(apiModule, 'getMessages').mockResolvedValue({ messages: messages || [], hasMore: false });

  if (!vi.isMockFunction(apiModule.uploadFile)) {
    vi.spyOn(apiModule, 'uploadFile').mockResolvedValue({ url: 'http://localhost:5001/uploads/test.png' });
  }

  return {
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path={path} element={ui} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    ),
  };
};
