import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { captureRange, resolveRange } from '../utils/codeAnchor';
import { renderWithProviders } from './utils/renderWithProviders';
import { mockSocket } from './mocks/mockSocket';
import { getMessages } from '../services/api';
import BoardPins from '../components/BoardPins';
import Chat from '../components/Chat';
import CodeEditor from '../components/CodeEditor';
import Room from '../pages/Room';
import { MockEditorInstance } from './mocks/mockMonaco';
import { simulateYjsInitialSync } from './utils/yjsSimulation';

const user = { _id: 'me', name: 'Mina' };
const roomId = 'ROOM01';
const thread = { objectId: 'sync', label: 'Sync', draft: { current: '' } };

describe('Board threads', () => {
  it('opens the source thread from room chat and keeps the two drafts separate', async () => {
    const link = { objectId: 'note1', label: 'Retry policy',
      code: { title: 'Line 2', start: { client: 42, clock: 1 }, end: { client: 42, clock: 4 } } };
    renderWithProviders(<Room />, {
      user, path: '/room/:roomId', route: '/room/ROOM01',
      roomData: { roomId, host: user, participants: [user], name: 'Flow' },
      messages: [{ _id: 'q1', text: 'Which step?', anchor: link, user: 'Lee', createdAt: new Date().toISOString() }],
    });
    const roomInput = await screen.findByLabelText('Message');
    fireEvent.change(roomInput, { target: { value: 'General question' } });
    fireEvent.click(await screen.findByText(/Open code · Line 2/));
    expect(await screen.findByText('Retry policy')).toBeInTheDocument();
    expect(screen.getByTitle('Code (Alt+3)')).toHaveAttribute('aria-pressed', 'true');
    const reply = screen.getByLabelText('Message');
    expect(reply).toHaveValue('');
    fireEvent.change(reply, { target: { value: 'Only on this object' } });
    fireEvent.click(screen.getByText('Show on board'));
    expect(screen.getByTitle('Whiteboard (Alt+1)')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Room chat' }));
    expect(screen.getByLabelText('Message')).toHaveValue('General question');
    fireEvent.click(await screen.findByText('Retry policy'));
    expect(screen.getByLabelText('Message')).toHaveValue('Only on this object');
    expect(mockSocket.getEmitted('chat-message')).toHaveLength(0);
  });

  it('follows a selected range across edits and reload, without jumping to unrelated replacement text', () => {
    const doc = new Y.Doc();
    const text = doc.getText('monaco');
    text.insert(0, 'a\nsync()\nb');
    const link = JSON.parse(JSON.stringify(captureRange(text, 2, 8, 'Line 2')));
    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
    peer.getText('monaco').insert(2, 'before\n');
    text.insert(8, 'after');
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer));
    const reload = new Y.Doc();
    Y.applyUpdate(reload, Y.encodeStateAsUpdate(doc));
    const source = reload.getText('monaco');
    const { from, to } = resolveRange(source, link);
    expect(source.toString().slice(from, to)).toBe('sync()');
    source.delete(from, to - from);
    source.insert(from, 'other()');
    expect(resolveRange(source, link)).toBeNull();
    expect(resolveRange(new Y.Doc().getText('monaco'), link)).toBeNull();
  });

  it('keeps a pin on its object through movement, zoom and removal', async () => {
    let renderBoard;
    const box = { left: 20, top: 40, width: 30, height: 50 };
    const objects = [{ id: 'sync', text: 'Sync', getBoundingRect: () => box }];
    const canvas = {
      getWidth: () => 600, getHeight: () => 480, viewportTransform: [1,0,0,1,0,0],
      on: (_, fn) => { renderBoard = fn; }, off: vi.fn(), getObjects: () => objects,
    };
    const open = vi.fn();
    render(<BoardPins canvas={canvas} threads={{ pins: new Set(['sync']), open }} />);
    const pin = await screen.findByRole('button', { name: 'Open discussion about Sync' });
    expect(pin.style.left).toBe('53px');
    box.left = 50;
    canvas.viewportTransform = [2,0,0,2,10,20];
    renderBoard();
    await waitFor(() => expect(pin.style.left).toBe('173px'));
    fireEvent.click(pin);
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ objectId: 'sync' }));
    objects.pop();
    renderBoard();
    await waitFor(() => expect(pin).not.toBeInTheDocument());
  });

  it('filters live replies and sends the board reference only on submit', async () => {
    const threads = { thread, remember: vi.fn(), attach: vi.fn() };
    renderWithProviders(<Chat user={user} roomId={roomId} threads={threads} />);
    mockSocket.connect();
    await waitFor(() => expect(getMessages).toHaveBeenCalledWith(roomId, undefined, 'sync'));
    act(() => {
      mockSocket.simulateServerEvent('chat-message', { _id: '1', text: 'Elsewhere' });
      mockSocket.simulateServerEvent('chat-message', { _id: '2', text: 'On this object', anchor: { objectId: 'sync' } });
    });
    expect(screen.queryByText('Elsewhere')).toBeNull();
    expect(screen.getByText('On this object')).toBeInTheDocument();
    const input = screen.getByLabelText('Message');
    fireEvent.change(input, { target: { value: 'Is this step needed?' } });
    expect(mockSocket.getEmitted('chat-message')).toHaveLength(0);
    fireEvent.submit(input.closest('form'));
    expect(mockSocket.getLastEmitted('chat-message').message.anchor).toMatchObject({ objectId: 'sync', label: 'Sync' });
    expect(threads.remember).toHaveBeenCalled();
  });

  it('attaches actual Yjs positions to a draft and does not publish the selection', async () => {
    const threads = { thread, picking: true, attach: vi.fn(), toast: vi.fn() };
    renderWithProviders(<CodeEditor roomId={roomId} user={user} threads={threads} />);
    act(() => simulateYjsInitialSync(mockSocket, 'sync()'));
    const button = await screen.findByText('Attach selection');
    const selection = vi.spyOn(MockEditorInstance.prototype, 'getSelection').mockReturnValue({
      startLineNumber: 1, endLineNumber: 1, endColumn: 7, getStartPosition: () => 0, getEndPosition: () => 6,
    });
    const model = vi.spyOn(MockEditorInstance.prototype, 'getModel').mockReturnValue({
      getValue: () => 'sync()', getOffsetAt: value => value,
    });
    try { fireEvent.click(button); } finally { selection.mockRestore(); model.mockRestore(); }
    expect(threads.attach).toHaveBeenCalledWith(expect.objectContaining({
      start: expect.objectContaining({ clock: 0 }), end: expect.objectContaining({ clock: 5 }),
    }));
    expect(mockSocket.getEmitted('chat-message')).toHaveLength(0);
  });
});
