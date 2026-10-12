import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

vi.mock('./Editor', () => ({
  default: function MockEditor({ content, onChange }) {
    return (
      <textarea
        aria-label="Document text"
        value={content.replace(/<\/p><p>/g, '\n').replace(/<\/?p>/g, '')}
        onChange={(event) => {
          const text = event.target.value;
          const html = text
            .split('\n')
            .map((line) => `<p>${line}</p>`)
            .join('');

          onChange(html, text);
        }}
      />
    );
  },
}));

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('writing workspace', () => {
  it('updates the word count when the document changes', () => {
    render(<App />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Document text' }), {
      target: { value: 'one two three' },
    });

    expect(screen.getByText(/3\s+words/)).toBeTruthy();
  });

  it('saves the document HTML in local storage', () => {
    render(<App />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Document text' }), {
      target: { value: 'A saved thought.' },
    });

    const savedDraft = JSON.parse(localStorage.getItem('east-pole-draft'));

    expect(savedDraft.body).toContain('A saved thought.');
    expect(savedDraft.body).toContain('<p>');
  });

  it('allows the title to be edited', () => {
    render(<App />);

    const title = screen.getByRole('textbox', { name: 'Document title' });

    fireEvent.change(title, {
      target: { value: 'My new title' },
    });

    expect(title.value).toBe('My new title');

    const savedDraft = JSON.parse(localStorage.getItem('east-pole-draft'));
    expect(savedDraft.title).toBe('My new title');
  });

  it('starts a blank document', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'New document' }));

    expect(
      screen.getByRole('textbox', { name: 'Document title' }).value,
    ).toBe('Untitled');

    expect(
      screen.getByRole('textbox', { name: 'Document text' }).value,
    ).toBe('');

    expect(screen.getByText(/0\s+words/)).toBeTruthy();
  });
});