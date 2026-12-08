import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';

afterEach(() => {
    cleanup();
    window.localStorage?.clear();
});

function renderApp() {
  return render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
}

describe('document workspace', () => {
  it('opens the first document on the index route', () => {
    renderApp();

    expect(screen.getByRole('heading', { name: 'Morning pages' })).toBeTruthy();
    expect(screen.getByText(/A quiet place to begin/)).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
  });

  it('keeps the document directory visible while changing routes', () => {
    renderApp();

    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'My documents' }));

    expect(screen.getByRole('heading', { name: 'My documents' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Document directory' })).toBeTruthy();
  });

  it('opens other documents in the content area while retaining the directory', () => {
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