import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from './App.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('writing workspace', () => {
  it('updates the word count as the document changes', () => {
    render(<App />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Document text' }), {
      target: { value: 'one two three' },
    });

    expect(screen.getByText('3 words')).toBeTruthy();
  });

  it('saves the current draft in local storage', () => {
    render(<App />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Document text' }), {
      target: { value: 'A saved thought.' },
    });

    expect(JSON.parse(localStorage.getItem('east-pole-draft')).body).toBe('A saved thought.');
  });

  it('starts a blank document', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'New document' }));

    expect(screen.getByRole('textbox', { name: 'Document title' }).value).toBe('Untitled');
    expect(screen.getByRole('textbox', { name: 'Document text' }).value).toBe('');
    expect(screen.getByText('0 words')).toBeTruthy();
  });
});