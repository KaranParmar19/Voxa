import React from 'react';
import { describe, it, expect } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from './utils/renderWithProviders';
import Docs from '../pages/Docs';

describe('Docs page', () => {
  it('renders architecture diagram, product screenshots with explicit dimensions, and all technical chapters', () => {
    const { container } = renderWithProviders(<Docs />, { route: '/docs' });

    expect(screen.getByRole('heading', { level: 1, name: /Documentation/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /System architecture/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Data model & indexing/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Self-hosting & Docker/i })).toBeInTheDocument();

    const imgs = Array.from(container.querySelectorAll('.docs-figure img'));
    expect(imgs.length).toBe(5);
    expect(imgs.some((img) => img.getAttribute('src') === '/docs/architecture.svg')).toBe(true);
    for (const img of imgs) {
      expect(img.getAttribute('alt')?.trim().length).toBeGreaterThan(10);
      expect(Number(img.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(img.getAttribute('height'))).toBeGreaterThan(0);
    }
  });

  it('filters API endpoints interactively and switches tabbed code examples', () => {
    renderWithProviders(<Docs />, { route: '/docs' });

    const socketFilter = screen.getByRole('button', { name: /Socket Events/i });
    fireEvent.click(socketFilter);
    expect(socketFilter).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('yjs-update')).toBeInTheDocument();
    expect(screen.queryByText('/api/auth/exchange-code')).not.toBeInTheDocument();

    const jsTab = screen.getByRole('tab', { name: 'JavaScript' });
    fireEvent.click(jsTab);
    expect(jsTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/const response = await fetch/i)).toBeInTheDocument();
  });

  it('filters documentation chapters via search input and displays empty state for misses', () => {
    renderWithProviders(<Docs />, { route: '/docs' });

    const search = screen.getByRole('textbox', { name: /Search Documentation/i });
    fireEvent.change(search, { target: { value: 'findOneAndDelete' } });
    expect(screen.getByRole('heading', { level: 2, name: /Auth, invites & security/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: /Keyboard shortcuts/i })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'nonexistent-keyword-xyz' } });
    expect(screen.getByText(/No matching entries/i)).toBeInTheDocument();
  });
});
