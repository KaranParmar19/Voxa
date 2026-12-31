import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SessionNotebook } from '../components/RoomFieldGuide';

it('flips each print independently and lets the keyboard move between them', () => {
  render(<SessionNotebook onSelect={vi.fn()} />);
  const invite = screen.getByRole('button', { name: 'Invite the team' });
  const split = screen.getByRole('button', { name: 'Work side by side' });
  const resume = screen.getByRole('button', { name: 'Pick it back up' });
  fireEvent.click(invite);
  fireEvent.keyDown(invite, { key: 'ArrowRight' });
  expect(split).toHaveFocus();
  fireEvent.click(split);
  expect(split).toHaveAttribute('aria-pressed', 'true');
  expect(invite).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(invite);
  expect(invite).toHaveAttribute('aria-pressed', 'false');
  fireEvent.keyDown(invite, { key: 'ArrowLeft' });
  expect(resume).toHaveFocus();
});

it('keeps chapter links and every demo destination available without scrolling', () => {
  const select = vi.fn();
  render(<SessionNotebook onSelect={select} />);
  for (const [title, tool, label] of [
    ['Invite the team', 'board', 'board'],
    ['Work side by side', 'wireframe', 'wireframe'],
    ['Pick it back up', 'code', 'editor'],
  ]) {
    const link = screen.getByRole('link', { name: title });
    expect(document.querySelector(link.hash)).toContainElement(screen.getByRole('heading', { name: title }));
    fireEvent.click(screen.getByRole('button', { name: 'Explore the ' + label }));
    expect(select).toHaveBeenLastCalledWith(tool);
  }
});
