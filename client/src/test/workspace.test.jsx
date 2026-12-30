import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from './utils/renderWithProviders';
import { mockSocket } from './mocks/mockSocket';
import { MockEditorInstance } from './mocks/mockMonaco';
import { simulateRemoteCodeEdit, simulateYjsInitialSync } from './utils/yjsSimulation';
import { roomDestination } from '../utils/roomDestination';
import Room from '../pages/Room';
import CodeEditor from '../components/CodeEditor';
import Chat from '../components/Chat';
import LiveCursors from '../components/LiveCursors';

const user = { _id: 'writer', name: 'Writer' };
const roomId = 'ROOM01';
const options = {
  user, route: '/room/ROOM01', path: '/room/:roomId',
  roomData: { roomId, name: 'Shared project', participants: [user], host: user, version: 2 },
};

describe('Workspace collaboration', () => {
  it('lets a participant follow someone beyond the first four avatars and stops when they leave', async () => {
    const participants = [user, ...['Lea', 'Raj', 'Max', 'Mina'].map(name => ({ name, _id: name }))];
    renderWithProviders(<Room />, { ...options, roomData: { ...options.roomData, participants } });
    fireEvent.click(await screen.findByLabelText('People in this room'));
    const list = screen.getByRole('dialog', { name: 'In the room' });
    act(() => mockSocket.simulateServerEvent('presence-update', { userId: 'Mina', view: 'whiteboard', speaking: true }));
    expect(list).toHaveTextContent('Speaking · Whiteboard');
    fireEvent.click(screen.getByLabelText('Follow Mina'));
    expect(mockSocket.getLastEmitted('request-stage')).toEqual({ roomId, presenter: 'Mina' });
    expect(list).not.toHaveAttribute('open');
    expect(screen.getByTitle('Stop Following')).toHaveTextContent('Following Mina');
    act(() => mockSocket.simulateServerEvent('user-left', { _id: 'Mina', name: 'Mina' }));
    expect(screen.queryByTitle('Stop Following')).toBeNull();
  });

  it('shows the remote tool and voice state and clears stale cursors on disconnect', () => {
    renderWithProviders(<LiveCursors roomId={roomId} viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }}
      presence={{ mina: { speaking: true } }} />);
    act(() => mockSocket.simulateServerEvent('cursor-move', {
      name: 'Mina', userId: 'mina', socketId: 'second', x: 80, y: 60, tool: 'pencil',
    }));
    expect(screen.getByText('Mina').parentElement.querySelector('.studio-glyph')).toBeInTheDocument();
    expect(screen.getByLabelText('Speaking')).toBeInTheDocument();
    act(() => mockSocket.simulateServerEvent('disconnect'));
    expect(screen.queryByText('Mina')).toBeNull();
  });

  it('adds the selected editor lines to a closed chat draft without sending anything', async () => {
    renderWithProviders(<Room />, options);
    fireEvent.change(await screen.findByLabelText('Message'), { target: { value: 'Should we retry?' } });
    fireEvent.click(screen.getByTitle('Hide Sidebar'));
    fireEvent.click(screen.getByTitle('Code (Alt+3)'));
    const discuss = await screen.findByLabelText('Discuss selected lines in chat', {}, { timeout: 10000 });
    fireEvent.click(discuss);
    expect(screen.queryByLabelText('Message')).toBeNull();
    const selection = vi.spyOn(MockEditorInstance.prototype, 'getSelection').mockReturnValue({
      startLineNumber: 8, startColumn: 1, endLineNumber: 10, endColumn: 1,
    });
    const model = vi.spyOn(MockEditorInstance.prototype, 'getModel').mockReturnValue({
      getValueInRange: () => 'connect();\nlisten();\n',
    });
    try {
      fireEvent.click(discuss);
    } finally {
      selection.mockRestore();
      model.mockRestore();
    }
    const draft = await screen.findByLabelText('Message');
    expect(draft).toHaveFocus();
    expect(draft.value).toContain('Should we retry?\n\nC++ · Lines 8–9\n```\nconnect();\nlisten();\n```');
    expect(mockSocket.getEmitted('chat-message')).toHaveLength(0);
  });

  it('wraps a selection in place and leaves Enter available for editing a snippet', () => {
    renderWithProviders(<Chat roomId={roomId} user={user} />);
    const input = screen.getByLabelText('Message');
    fireEvent.change(input, { target: { value: 'Try sync() here' } });
    input.setSelectionRange(4, 10);
    fireEvent.click(screen.getByLabelText('Format a snippet'));
    expect(input).toHaveValue('Try \n```\nsync()\n```\n here');
    input.setSelectionRange(10, 10);
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true);
    expect(input.value).toContain('sync()');
    expect(mockSocket.getEmitted('chat-message')).toHaveLength(0);
  });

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
