import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderWithProviders } from './utils/renderWithProviders';
import { SmoothScrollContext } from '../context/SmoothScrollContext';
import Home from '../pages/Home';

it('opens the board from the review and targets the beginning of the notebook turn', () => {
  const scrollTo = vi.fn();
  const value = { scrollTo, lenis: { current: null }, subscribe: () => () => {} };
  const { container } = renderWithProviders(
    <SmoothScrollContext.Provider value={value}><Home /></SmoothScrollContext.Provider>,
    { route: '/' }
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Wireframes' }));
  const review = within(container.querySelector('#room-assembly'));
  for (const name of ['See how Voxa helps', 'See the handoff', 'Try the shared board']) {
    fireEvent.click(review.getByRole('button', { name }));
  }
  expect(screen.getByRole('tab', { name: 'Whiteboard' })).toHaveAttribute('aria-selected', 'true');
  expect(scrollTo).toHaveBeenCalledWith(container.querySelector('.notebook-turn-stage'), { offset: 0 });
});
