import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { RoomLayers } from '../components/RoomFieldGuide';

it('walks through a failed save and keeps the chosen teammate across views', () => {
  render(<RoomLayers />);
  const button = name => screen.getByRole('button', { name });
  const controls = within(screen.getByRole('group', { name: 'Follow the example' }));
  expect(screen.queryByText('keepDraft();')).toBeNull();
  fireEvent.click(button('Follow Lee'));
  expect(screen.getByText('keepDraft();')).toBeVisible();
  fireEvent.click(button('Stacked'));
  expect(button('Inspect Shared code editor layer')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(screen.getByRole('slider'), { target: { value: '60' } });
  expect(button('Exploded')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(button('Scene'));
  fireEvent.click(button('Follow Sam'));
  expect(screen.getByText('The draft survives.')).toBeVisible();
  fireEvent.click(button('Start over'));
  expect(controls.getByRole('button', { name: 'Whiteboard' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByText('keepDraft();')).toBeNull();
});
