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

  it('keeps the document directory visible while changing routes', () => {
    renderApp();

    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'My documents' }));

    expect(screen.getByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
  });

  it('opens a selected document in the content area while retaining the directory', () => {
    renderApp();

    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
    expect(screen.getByText('Writing')).toBeTruthy();
    expect(screen.getByText('Projects')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Morning pages' }));

    expect(screen.getByRole('heading', { name: 'Morning pages' })).toBeTruthy();
    expect(screen.getByText(/A quiet place to begin/)).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Garden plan' }));

    expect(screen.getByRole('heading', { name: 'Garden plan' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Spring' })).toBeTruthy();
    expect(screen.getByText('Prepare the raised beds')).toBeTruthy();
  });

  it('shows the documents landing content from the directory root', () => {
    renderApp();

    fireEvent.click(screen.getByRole('link', { name: 'My documents' }));

    expect(screen.getByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(screen.getByText(/Select a document from the directory/)).toBeTruthy();
  });
});