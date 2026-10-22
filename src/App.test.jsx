import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderApp() {
  return render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
}

describe('writing workspace', () => {
  it('updates the word count as the document changes', () => {
    renderApp();

    fireEvent.change(screen.getByRole('textbox', { name: 'Document text' }), {
      target: { value: 'one two three' },
    });

    expect(screen.getByText('3 words')).toBeTruthy();
  });

  it('saves the current draft in local storage', () => {
    renderApp();

    fireEvent.change(screen.getByRole('textbox', { name: 'Document text' }), {
      target: { value: 'A saved thought.' },
    });

    expect(JSON.parse(localStorage.getItem('east-pole-draft')).body).toBe('A saved thought.');
  });

  it('starts a blank document', () => {
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: 'New document' }));

    expect(screen.getByRole('textbox', { name: 'Document title' }).value).toBe('Untitled');
    expect(screen.getByRole('textbox', { name: 'Document text' }).value).toBe('');
    expect(screen.getByText('0 words')).toBeTruthy();
  });

  it('keeps the sidebar visible while changing routes', () => {
    renderApp();

    fireEvent.click(screen.getByRole('link', { name: 'Documents' }));

    expect(screen.getByRole('heading', { name: 'Documents' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Directory tree' })).toBeTruthy();
  });

  it('allows the directory folder to be collapsed and expanded', () => {
    renderApp();

    const folder = screen.getByText('Workspace');
    fireEvent.click(folder);
    expect(folder.parentElement.open).toBe(false);

    fireEvent.click(folder);
    expect(folder.parentElement.open).toBe(true);
  });
});