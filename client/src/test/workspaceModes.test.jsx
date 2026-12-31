import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from './utils/renderWithProviders';
import { mockSocket } from './mocks/mockSocket';
import Room from '../pages/Room';
import CommandPalette from '../components/CommandPalette';
import BoardTour from '../components/BoardTour';

const user = { _id: 'member', name: 'Rae' };
const options = {
    route: '/room/FOCUS1', path: '/room/:roomId', user,
    roomData: { roomId: 'FOCUS1', participants: [user], name: 'Studio', host: user },
};

describe('Workspace modes', () => {
    it('preserves chat drafts, blocks editing in a tour and returns through focus to the original workspace', async () => {
        const { container } = renderWithProviders(<Room />, options);
        const draft = await screen.findByLabelText('Message');
        fireEvent.change(draft, { target: { value: 'Keep this' } });
        const studio = container.querySelector('.voxa-studio');
        fireEvent.keyDown(draft, { key: 'F', shiftKey: true });
        expect(studio).toHaveAttribute('data-mode', 'work');
        fireEvent.keyDown(window, { key: 'F', shiftKey: true });
        expect(studio).toHaveAttribute('data-mode', 'focus');
        expect(screen.getByTitle('Pencil (P)')).toHaveAttribute('aria-pressed', 'true');
        fireEvent.keyDown(window, { key: 'P', shiftKey: true });
        expect(studio).toHaveAttribute('data-mode', 'present');
        expect(screen.queryByLabelText('Drawing tools')).toBeNull();
        fireEvent.keyDown(window, { key: 'Delete' });
        act(() => window.dispatchEvent(new CustomEvent('voxa-command', { detail: { commandId: 'action-template' } })));
        expect(mockSocket.getEmitted('draw-data')).toHaveLength(0);
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(studio).toHaveAttribute('data-mode', 'focus');
        fireEvent.click(screen.getByText('Exit focus'));
        expect(screen.getByLabelText('Message')).toHaveValue('Keep this');
        expect(screen.getByTitle('Pencil (P)')).toHaveAttribute('aria-pressed', 'true');
    });

    it('closes commands before leaving focus and remembers the last command', async () => {
        renderWithProviders(<Room />, options);
        fireEvent.click(await screen.findByTitle('Commands (Ctrl+K)'));
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'focus' } });
        fireEvent.keyDown(window, { key: 'Enter' });
        fireEvent.click(screen.getByLabelText('Open commands'));
        expect(screen.getAllByRole('option')[0]).toHaveTextContent('Exit focus mode');
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByRole('combobox')).toBeNull();
        expect(screen.getByText('Exit focus')).toBeInTheDocument();
    });

    it('keeps unavailable commands out of viewer and narrow layouts', () => {
        render(<CommandPalette isOpen mobile readOnly onExecute={vi.fn()} onClose={vi.fn()} />);
        expect(screen.queryByText('Clear Canvas')).toBeNull();
        expect(screen.queryByText('Toggle Split View')).toBeNull();
        expect(screen.queryByText('Pen Tool')).toBeNull();
        expect(screen.getByText('Present board')).toBeInTheDocument();
    });

    it('visits labeled objects in board order, skips ink, and restores on exit', async () => {
        const shape = (id, left) => ({ id, text: id, getBoundingRect: () => ({ left, top: 10, width: 100, height: 50 }) });
        const canvas = { getWidth: () => 800, getHeight: () => 600, on: vi.fn(), off: vi.fn(),
            getObjects: () => [shape('Review', 400), { ...shape('ink', 200), type: 'path' }, shape('Start', 10)] };
        const show = vi.fn();
        const restore = vi.fn();
        const { unmount } = render(<BoardTour canvas={canvas} show={show} restore={restore} />);
        fireEvent.keyDown(window, { key: 'ArrowRight' });
        expect(screen.getByText('Start')).toBeInTheDocument();
        await waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ offsetX: 250 })));
        fireEvent.click(screen.getByLabelText('Next stop'));
        expect(screen.getByText('Review')).toBeInTheDocument();
        expect(screen.getByLabelText('Next stop')).toBeDisabled();
        fireEvent.keyDown(window, { key: 'Home' });
        expect(screen.getByText('Whole board')).toBeInTheDocument();
        unmount();
        expect(restore).toHaveBeenCalledTimes(1);
    });
});
