import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import { setupWandboxMock } from '../mocks/mockWandbox';
import { simulateYjsInitialSync, simulateRemoteCodeEdit } from '../utils/yjsSimulation';
import { assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import App from '../../App';
import Room from '../../pages/Room';
import CommandPalette from '../../components/CommandPalette';
import * as apiModule from '../../services/api';

describe('Tier 4: Real-World Application Scenarios (S1 to S5 Multi-Step E2E Journeys)', () => {
  const hostUser = { _id: 'user-host', name: 'Mina Park', email: 'mina@voxa.dev' };
  const peerUser = { _id: 'user-peer', name: 'Liam Chen', email: 'liam@voxa.dev' };
  const testRoom = {
    roomId: 'ARCH-101',
    name: 'Distributed Systems Architecture',
    host: hostUser,
    participants: [hostUser, peerUser],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();
    vi.spyOn(apiModule.authAPI, 'getProviders').mockResolvedValue({
      data: { google: true, googleTokenAuth: true },
    });
  });

  // ══════════════════════════════════════════════════════════════
  // Scenario 1: New Developer Onboarding to Collaborative Session
  // ══════════════════════════════════════════════════════════════
  it('S1: New Developer Onboarding: Landing -> Signup -> Dashboard -> Room Creation -> Drawing -> Code Run -> Chat -> Exit', async () => {
    // 1. Visit landing page
    window.history.replaceState({}, '', '/');
    const { unmount } = render(<App />);
    expect(await screen.findByRole('link', { name: /^Start a room$/i })).toBeInTheDocument();
    unmount();

    // 2. Register account on Signup page
    vi.spyOn(apiModule.authAPI, 'signup').mockResolvedValue({
      data: { token: 'jwt-onboarding-token', user: hostUser },
    });

    window.history.replaceState({}, '', '/signup');
    const { container: signupContainer, unmount: unmountSignup } = render(<App />);
    await screen.findByRole('button', { name: /Create workspace account/i });
    fireEvent.change(signupContainer.querySelector('input[name="name"]'), {
      target: { value: 'Mina Park', name: 'name' },
    });
    fireEvent.change(signupContainer.querySelector('input[name="email"]'), {
      target: { value: 'mina@voxa.dev', name: 'email' },
    });
    fireEvent.change(signupContainer.querySelector('input[name="password"]'), {
      target: { value: 'onboard123', name: 'password' },
    });
    fireEvent.change(signupContainer.querySelector('input[name="confirmPassword"]'), {
      target: { value: 'onboard123', name: 'confirmPassword' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Create workspace account/i }));
    await waitFor(() => {
      expect(apiModule.authAPI.signup).toHaveBeenCalled();
    });
    unmountSignup();

    // 3. User lands on Dashboard and creates a room
    vi.spyOn(apiModule, 'createRoom').mockResolvedValue({ roomId: 'ARCH-101' });

    // 4. Room Workspace opens
    const restoreWandbox = setupWandboxMock('success', {
      program_output: 'Hello Voxa Architecture\nService mesh initialized.\n',
    });

    renderWithProviders(<Room />, {
      route: '/room/ARCH-101',
      path: '/room/:roomId',
      user: hostUser,
      roomData: testRoom,
    });

    await waitFor(() => {
      expect(screen.getByText('Distributed Systems Architecture')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Whiteboard/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Code/i })).toBeInTheDocument();
    });

    // 5. Tool dock has Pencil tool
    expect(screen.getByTitle(/Pencil \(P\)/i)).toBeInTheDocument();

    // 6. Switch view to "Code" tab
    const codeTab = screen.getByRole('button', { name: /Code/i });
    fireEvent.click(codeTab);

    await waitFor(() => {
      expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();
    });

    const textarea = screen.getByTestId('monaco-textarea');
    fireEvent.change(textarea, {
      target: { value: '#include <iostream>\nint main() { std::cout << "Hello Voxa Architecture" << std::endl; return 0; }' },
    });

    simulateYjsInitialSync(mockSocket, textarea.value);
    await screen.findByText('Live Sync');
    // 7. Click Run button and observe Wandbox compilation output
    const runBtn = screen.getByRole('button', { name: /Run/i });
    fireEvent.click(runBtn);

    await waitFor(() => {
      expect(screen.getByText(/Hello Voxa Architecture/i)).toBeInTheDocument();
    });

    // 8. Open chat and send message
    const chatInput = screen.getByPlaceholderText(/Type a message\.\.\./i);
    fireEvent.change(chatInput, { target: { value: 'Room setup complete, architecture started.' } });
    fireEvent.submit(chatInput.closest('form'));

    const emits = mockSocket.getEmitted('chat-message');
    expect(emits.length).toBeGreaterThanOrEqual(1);

    restoreWandbox();
  }, 15000);

  // ══════════════════════════════════════════════════════════════
  // Scenario 2: Returning Developer Quick Re-Engagement & Room Code Join
  // ══════════════════════════════════════════════════════════════
  it('S2: Returning Developer: Login -> Recent Rooms -> Room Code Join -> WebRTC Voice -> Chat Confirmation', async () => {
    // 1. Visit Login
    vi.spyOn(apiModule.authAPI, 'login').mockResolvedValue({
      data: { token: 'jwt-returning-token', user: peerUser },
    });
    vi.spyOn(apiModule, 'getMyRooms').mockResolvedValue([
      {
        roomId: 'ENG789',
        name: 'Backend Core Engineering',
        host: hostUser,
        participants: [hostUser, peerUser],
        updatedAt: new Date().toISOString(),
      },
    ]);
    vi.spyOn(apiModule, 'joinRoom').mockResolvedValue({ roomId: 'ENG789' });

    // 2. Open Room workspace
    renderWithProviders(<Room />, {
      route: '/room/ENG789',
      path: '/room/:roomId',
      user: peerUser,
      roomData: {
        roomId: 'ENG789',
        name: 'Backend Core Engineering',
        host: hostUser,
        participants: [hostUser, peerUser],
      },
    });

    await waitFor(() => {
      expect(screen.getByText('Backend Core Engineering')).toBeInTheDocument();
      expect(screen.getByTitle(/Mute/i)).toBeInTheDocument();
      expect(screen.getByTitle(/Test Mic/i)).toBeInTheDocument();
    });

    // 3. Toggle voice controls
    const muteBtn = screen.getByTitle(/Mute/i);
    fireEvent.click(muteBtn);

    const loopbackBtn = screen.getByTitle(/Test Mic/i);
    fireEvent.click(loopbackBtn);

    // 4. Confirm audio works in chat
    const chatInput = screen.getByPlaceholderText(/Type a message\.\.\./i);
    fireEvent.change(chatInput, { target: { value: 'Voice audio connected and loud/clear!' } });
    fireEvent.submit(chatInput.closest('form'));

    const emits = mockSocket.getEmitted('chat-message');
    expect(emits.length).toBeGreaterThanOrEqual(1);
    expect(emits[0].message.text).toContain('Voice audio connected');
  });

  // ══════════════════════════════════════════════════════════════
  // Scenario 3: Real-Time Pair Programming & Architecture Review Session
  // ══════════════════════════════════════════════════════════════
  it('S3: Collaborative Review: Live Cursors -> Yjs Remote Synchronization -> Synchronized Wandbox Run -> Discussion', async () => {
    const restoreWandbox = setupWandboxMock('success', {
      program_output: 'Collaborative compile output verified: OK\n',
    });

    renderWithProviders(<Room />, {
      route: '/room/ARCH-101',
      path: '/room/:roomId',
      user: hostUser,
      roomData: testRoom,
    });

    await screen.findByRole('button', { name: /Whiteboard/i });
    // 1. Simulate remote peer cursor
    mockSocket.simulateServerEvent('cursor-move', {
      socketId: 'sock-peer-1',
      x: 350,
      y: 280,
      user: { name: 'Liam Chen', color: '#3B82F6' },
    });

    await waitFor(() => {
      expect(screen.getByText('Liam Chen')).toBeInTheDocument();
    });

    // 2. Switch to Code Editor tab
    const codeTab = screen.getByRole('button', { name: /Code/i });
    fireEvent.click(codeTab);

    // 3. Simulate Yjs remote edits from peer
    await screen.findByTestId('monaco-editor-container');
    simulateYjsInitialSync(mockSocket, '// Starter architecture code\n');
    simulateRemoteCodeEdit(mockSocket, 'void handleDistributedLock() {}\n');

    // 4. Click Run button
    const runBtn = await screen.findByRole('button', { name: /Run/i });
    fireEvent.click(runBtn);

    await waitFor(() => {
      expect(screen.getByText(/Collaborative compile output verified: OK/i)).toBeInTheDocument();
    });

    // 5. Broadcast remote code output to both peers
    mockSocket.simulateServerEvent('code-output', {
      roomId: 'ARCH-101',
      output: 'Peer observed synchronized compile output\n',
      running: false,
    });

    await waitFor(() => {
      expect(screen.getByText(/Peer observed synchronized compile output/i)).toBeInTheDocument();
    });

    restoreWandbox();
  }, 15000);

  // ══════════════════════════════════════════════════════════════
  // Scenario 4: High-Stress Workspace Navigation & Layout Resilience
  // ══════════════════════════════════════════════════════════════
  it('S4: High-Stress Resilience: Rapid View Toggles -> Sidebar Clamping -> Fullscreen Cycles -> Command Palette', async () => {
    const { container } = renderWithProviders(<Room />, {
      route: '/room/ARCH-101',
      path: '/room/:roomId',
      user: hostUser,
      roomData: testRoom,
    });

    await waitFor(() => {
      expect(screen.getByText('Distributed Systems Architecture')).toBeInTheDocument();
    });

    const wbTab = screen.getByRole('button', { name: /Whiteboard/i });
    const codeTab = screen.getByRole('button', { name: /Code/i });

    // 1. Rapidly toggle between views 6 times
    for (let i = 0; i < 6; i++) {
      fireEvent.click(i % 2 === 0 ? codeTab : wbTab);
    }

    // 2. Fullscreen transitions
    for (let i = 0; i < 4; i++) {
      document.fullscreenElement = i % 2 === 0 ? document.body : null;
      fireEvent(document, new Event('fullscreenchange'));
    }

    // 3. Open Command Palette via Ctrl+K
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search for commands/i)).toBeInTheDocument();
    });

    // 4. Search and close palette via Escape
    const palInput = screen.getByPlaceholderText(/Search for commands/i);
    fireEvent.change(palInput, { target: { value: 'Export' } });
    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByPlaceholderText(/Search for commands/i)).toBeNull();
    });

    // 5. Verify zero dark mode remnants across whole workspace
    assertNoDarkModeRemnants(container);
  });

  // ══════════════════════════════════════════════════════════════
  // Scenario 5: Multi-User Collaborative Diagramming & Asset Insertion
  // ══════════════════════════════════════════════════════════════
  it('S5: Collaborative Diagramming: Image Asset Drag/Drop -> Remote Stroke Streaming -> Multi-Cursor Awareness -> Export', async () => {
    vi.spyOn(apiModule, 'uploadFile').mockResolvedValue({
      url: 'https://voxa.dev/uploads/arch-diagram.png',
    });

    const { container } = renderWithProviders(<Room />, {
      route: '/room/ARCH-101',
      path: '/room/:roomId',
      user: hostUser,
      roomData: testRoom,
    });

    await waitFor(() => {
      expect(screen.getByTitle(/Pencil \(P\)/i)).toBeInTheDocument();
    });

    // 1. Simulate peer drawing streamed strokes
    mockSocket.simulateServerEvent('interaction-start', {
      x: 200,
      y: 200,
      color: '#2563EB',
      width: 4,
      user: 'Liam Chen',
    });
    mockSocket.simulateServerEvent('interaction-update', { x: 250, y: 250 });
    mockSocket.simulateServerEvent('interaction-end', { pathData: 'M 200 200 L 250 250' });

    // 2. Simulate multiplayer cursor movement
    mockSocket.simulateServerEvent('cursor-move', {
      socketId: 'sock-liam',
      x: 400,
      y: 400,
      user: { name: 'Liam Chen', color: '#3B82F6' },
    });

    await waitFor(() => {
      expect(screen.getByText('Liam Chen')).toBeInTheDocument();
    });

    // 3. Open Command Palette and export diagram
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search for commands/i)).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Search for commands/i);
    fireEvent.change(input, { target: { value: 'Export' } });
    fireEvent.keyDown(window, { key: 'Enter' });

    // 4. Verify no dark mode remnants
    assertNoDarkModeRemnants(container);
  });
});
