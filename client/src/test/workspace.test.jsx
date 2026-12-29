import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from './utils/renderWithProviders';
import { mockSocket } from './mocks/mockSocket';
import { simulateRemoteCodeEdit, simulateYjsInitialSync } from './utils/yjsSimulation';
import { roomDestination } from '../utils/roomDestination';
import Room from '../pages/Room';
import CodeEditor from '../components/CodeEditor';
import Chat from '../components/Chat';

const user = { _id: 'writer', name: 'Writer' };
const roomId = 'ROOM01';
const options = {
  user, route: '/room/ROOM01', path: '/room/:roomId',
  roomData: { roomId, name: 'Shared project', participants: [user], host: user, version: 2 },
};

describe('Workspace collaboration', () => {
  it('keeps the active shape while changing ink and opens note placement from an empty board', async () => {
    renderWithProviders(<Room />, options);
    fireEvent.click(await screen.findByText('Add a note'));
    expect(screen.getByText(/click to place a note/i)).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Rectangle (R)'));
    fireEvent.click(screen.getByLabelText('Vermilion'));
    expect(screen.getByTitle('Rectangle (R)')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Vermilion')).toHaveAttribute('aria-pressed', 'true');
    expect(mockSocket.getEmitted('clear-canvas')).toHaveLength(0);
  });

  it('resizes the split workspace by keyboard within its limits and resets it', async () => {
    renderWithProviders(<Room />, options);
    fireEvent.click(await screen.findByText('Split'));
    const divider = screen.getByTestId('split-pane-divider');
    for (const [key, value] of [['Home', 25], ['ArrowLeft', 25], ['ArrowRight', 30], ['End', 75], ['Enter', 50]]) {
      fireEvent.keyDown(divider, { key });
      expect(divider).toHaveAttribute('aria-valuenow', String(value));
    }
  });

  it('keeps signed-in invite navigation local and preserves the token case', () => {
    expect(roomDestination('?room=abc123&invite=Token_X-y')).toBe('/join/ABC123?invite=Token_X-y');
    expect(roomDestination('?room=abc123')).toBe('/room/ABC123');
    expect(roomDestination('?room=//example.com')).toBe('/dashboard');
  });

  it('retains the chat draft, counts unread messages and clears the count on opening', async () => {
    renderWithProviders(<Room />, options);
    const input = await screen.findByLabelText('Message');
    fireEvent.change(input, { target: { value: 'unsent draft' } });
    fireEvent.click(screen.getByTitle('Hide Sidebar'));
    act(() => mockSocket.simulateServerEvent('chat-message', { _id: 'msg', text: 'Hello' }));
    expect(screen.getByLabelText('1 unread messages')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Show Sidebar'));
    expect(screen.getByLabelText('Message')).toHaveValue('unsent draft');
    expect(screen.queryByLabelText('1 unread messages')).toBeNull();
  });

  it('shows undelivered messages offline and retries without duplicating the bubble', async () => {
    renderWithProviders(<Chat roomId={roomId} user={user} />);
    const input = screen.getByLabelText('Message');
    fireEvent.change(input, { target: { value: 'Send again' } });
    fireEvent.submit(input.closest('form'));
    const retry = await screen.findByText(/Offline.*Retry/);
    expect(mockSocket.getEmitted('chat-message')).toHaveLength(0);
    mockSocket.connect();
    fireEvent.click(retry);
    expect(mockSocket.getEmitted('chat-message')).toHaveLength(1);
    expect(screen.getAllByText('Send again')).toHaveLength(1);
    expect(screen.queryByText(/Offline.*Retry/)).toBeNull();
  });

  it('prevents editing after a live viewer downgrade', async () => {
    renderWithProviders(<Room />, { ...options, roomData: { ...options.roomData, host: { _id: 'host' } } });
    await screen.findByRole('group', { name: 'Drawing tools' });
    await waitFor(() => expect(mockSocket.getEmitted('join-room')).toHaveLength(1));
    act(() => mockSocket.simulateServerEvent('role-changed', { userId: user._id, role: 'viewer' }));
    expect(screen.queryByRole('group', { name: 'Drawing tools' })).toBeNull();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    window.dispatchEvent(new CustomEvent('voxa-command', { detail: { commandId: 'action-clear' } }));
    expect(confirm).not.toHaveBeenCalled();
    expect(mockSocket.getEmitted('clear-canvas')).toHaveLength(0);
    confirm.mockRestore();
  });

  it('does not echo received edits and requests fresh state after rejoining', async () => {
    mockSocket.connect();
    renderWithProviders(<CodeEditor user={user} roomId={roomId} />);
    act(() => {
      simulateYjsInitialSync(mockSocket, 'shared code');
      simulateRemoteCodeEdit(mockSocket, 'peer');
    });
    await screen.findByText('Live Sync');
    act(() => mockSocket.disconnect());
    expect(screen.queryByText('Live Sync')).toBeNull();
    act(() => { mockSocket.connect(); mockSocket.simulateServerEvent('room-ready', { roomId }); });
    expect(mockSocket.getEmitted('yjs-join')).toHaveLength(2);
    expect(mockSocket.getEmitted('yjs-update')).toHaveLength(0);
  });

  it('stops waiting for a compiler request and ignores its late response', async () => {
    let finish;
    const request = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    try {
      renderWithProviders(<CodeEditor user={user} roomId={roomId} />);
      act(() => simulateYjsInitialSync(mockSocket, 'int main() {}'));
      fireEvent.click(screen.getByRole('button', { name: 'Run' }));
      await waitFor(() => expect(request).toHaveBeenCalled());
      const { signal } = request.mock.calls[0][1];
      fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
      expect(signal.aborted).toBe(true);
      await act(async () => finish({ ok: true, json: async () => ({ program_output: 'Late result' }) }));
      expect(screen.queryByText('Late result')).toBeNull();
      expect(mockSocket.getLastEmitted('code-output').running).toBe(false);
    } finally { request.mockRestore(); }
  });
});
