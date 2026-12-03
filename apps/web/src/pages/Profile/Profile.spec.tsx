import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Profile } from './Profile';
import * as authApi from '../../api/auth';

vi.mock('../../api/auth', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  getProfile: vi.fn(),
  clearStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
}));

describe('Profile Component (Autoryzacja i Profil Użytkownika)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authApi.getStoredToken).mockReturnValue(null);
  });

  it('powinien domyślnie wyświetlać formularz logowania dla niezalogowanego użytkownika', () => {
    render(<Profile />);

    expect(screen.getByRole('heading', { name: /Autoryzacja/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Adres e-mail/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Hasło/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Zaloguj się/i })).toBeInTheDocument();
  });

  it('powinien przełączyć zakładkę na rejestrację po kliknięciu przycisku "Rejestracja"', async () => {
    const user = userEvent.setup();
    render(<Profile />);

    await user.click(screen.getByRole('button', { name: /Rejestracja/i }));

    expect(screen.getByLabelText(/Nazwa użytkownika/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Utwórz konto/i })).toBeInTheDocument();
  });

  it('powinien zalogować użytkownika i wyświetlić dane jego profilu', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.loginUser).mockResolvedValueOnce({
      accessToken: 'fake-jwt-token',
      user: { id: 'u1', email: 'test@app.ru', username: 'Ksygzywygzy' },
    });
    vi.mocked(authApi.getProfile).mockResolvedValueOnce({
      id: 'u1',
      email: 'test@app.ru',
      username: 'Ksygzywygzy',
      role: 'USER',
      createdAt: '2026-11-15T10:00:00.000Z',
    });

    render(<Profile />);

    await user.type(screen.getByLabelText(/Adres e-mail/i), 'test@app.ru');
    await user.type(screen.getByLabelText(/Hasło/i), 'TajneHaslo123');
    await user.click(screen.getByRole('button', { name: /Zaloguj się/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Twój Profil/i })).toBeInTheDocument();
      expect(screen.getByText('Ksygzywygzy')).toBeInTheDocument();
      expect(screen.getAllByText('test@app.ru').length).toBeGreaterThan(0);
    });
  });

  it('powinien wyświetlić komunikat błędu, gdy logowanie zakończy się niepowodzeniem', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.loginUser).mockRejectedValueOnce(
      new Error('Nieprawidłowy e-mail lub hasło'),
    );

    render(<Profile />);

    await user.type(screen.getByLabelText(/Adres e-mail/i), 'zly@email.pl');
    await user.type(screen.getByLabelText(/Hasło/i), 'zlehaslo123');
    await user.click(screen.getByRole('button', { name: /Zaloguj się/i }));

    expect(await screen.findByText(/Nieprawidłowy e-mail lub hasło/i)).toBeInTheDocument();
  });
});