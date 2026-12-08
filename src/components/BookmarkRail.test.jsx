import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookmarkRail from './BookmarkRail.jsx';

// This project keeps DOM cleanup explicit, so each test starts with an empty body.
afterEach(cleanup);

const BOOKMARKS = [
  { id: 'b1', label: 'Intro' },
  { id: 'b2', label: 'Middle' },
];

describe('BookmarkRail', () => {
  it('is titled Bookmarks, with a bookmark icon', () => {
    render(<BookmarkRail bookmarks={BOOKMARKS} onJump={vi.fn()} onDelete={vi.fn()} />);
    const heading = screen.getByRole('heading', { name: 'Bookmarks' });
    expect(heading.querySelector('svg.bookmark-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('navigation', { name: 'Bookmarks' })).toBeTruthy();
  });

  it('explains how to make the first bookmark', () => {
    render(<BookmarkRail bookmarks={[]} onJump={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/No bookmarks yet/i)).toBeTruthy();
  });

  it('lists bookmarks in creation order', () => {
    render(<BookmarkRail bookmarks={BOOKMARKS} onJump={vi.fn()} onDelete={vi.fn()} />);
    const labels = screen.getAllByText(/Intro|Middle/).map((node) => node.textContent);
    expect(labels).toEqual(['Intro', 'Middle']);
  });

  it('jumps when a bookmark is clicked', () => {
    const onJump = vi.fn();
    render(<BookmarkRail bookmarks={BOOKMARKS} onJump={onJump} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Intro' }));
    expect(onJump).toHaveBeenCalledWith(BOOKMARKS[0]);
  });

  it('deletes when the remove button is used', () => {
    const onDelete = vi.fn();
    render(<BookmarkRail bookmarks={BOOKMARKS} onJump={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete bookmark Middle' }));
    expect(onDelete).toHaveBeenCalledWith(BOOKMARKS[1]);
  });

  it('says so when the backend has no bookmarks table', () => {
    render(<BookmarkRail bookmarks={[]} onJump={vi.fn()} onDelete={vi.fn()} unavailable />);
    expect(screen.getByText(/Bookmarks are unavailable/i)).toBeTruthy();
  });
});