import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { DeckDetailsResponse } from '@quiz-app/shared-types';
import { DeckCreate } from './DeckCreate';
import * as decksApi from '../../../api/decks';
import * as authApi from '../../../api/auth';

vi.mock('../../../api/decks', () => ({
  createDeck: vi.fn(),
}));

vi.mock('../../../api/auth', () => ({
  getStoredToken: vi.fn(),
}));

vi.mock('../../../components/DeckElements/CreateComponents/SetTittle', () => ({
  SetTittle: ({ title, onTitleChange }: { title: string; onTitleChange: (val: string) => void }) => (
    <input
      aria-label="Tytuł talii"
      value={title}
      onChange={(e) => onTitleChange(e.target.value)}
    />
  ),
}));

vi.mock('../../../components/DeckElements/CreateComponents/AddFlashcard', () => ({
  AddFlashcard: ({
    id,
    flashcard,
    onChange,
    onDelete,
  }: {
    id: number;
    flashcard: { frontText: string; backText: string };
    onChange: (field: 'frontText' | 'backText' | 'hint', val: string) => void;
    onDelete: () => void;
  }) => (
    <div data-testid={`flashcard-item-${id}`}>
      <input
        aria-label={`Pytanie ${id}`}
        value={flashcard.frontText}
        onChange={(e) => onChange('frontText', e.target.value)}
      />
      <input
        aria-label={`Odpowiedź ${id}`}
        value={flashcard.backText}
        onChange={(e) => onChange('backText', e.target.value)}
      />
      <button type="button" onClick={onDelete}>
        Usuń fiszkę {id}
      </button>
    </div>
  ),
}));

describe('DeckCreate Component (Tworzenie Talii Fiszek)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authApi.getStoredToken).mockReturnValue('valid-jwt-token');
  });

  const renderComponent = () =>
    render(
      <MemoryRouter>
        <DeckCreate />
      </MemoryRouter>,
    );

  it('powinien wyświetlić błąd, gdy niezalogowany użytkownik próbuje zapisać talię', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.getStoredToken).mockReturnValue(null);

    renderComponent();
    await user.click(screen.getByRole('button', { name: /Zatwierdź talię fiszek/i }));

    expect(
      await screen.findByText(/Musisz być zalogowany, aby móc zapisać talię fiszek/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Zaloguj się tutaj/i })).toBeInTheDocument();
    expect(decksApi.createDeck).not.toHaveBeenCalled();
  });

  it('powinien zablokować zapis i pokazać błąd, gdy nie podano tytułu talii', async () => {
    const user = userEvent.setup();
    renderComponent();

    await user.click(screen.getByRole('button', { name: /Zatwierdź talię fiszek/i }));

    expect(await screen.findByText(/Podaj tytuł talii przed zapisaniem/i)).toBeInTheDocument();
    expect(decksApi.createDeck).not.toHaveBeenCalled();
  });

  it('powinien zgłosić błąd, gdy druga fiszka jest wypełniona tylko częściowo (brak odpowiedzi)', async () => {
    const user = userEvent.setup();
    renderComponent();

    await user.type(screen.getByLabelText('Tytuł talii'), 'Sieci Komputerowe');
    await user.type(screen.getByLabelText('Pytanie 1'), 'Port HTTP?');
    await user.type(screen.getByLabelText('Odpowiedź 1'), '80');

    await user.click(screen.getByRole('button', { name: /\+ Dodaj fiszkę/i }));
    await user.type(screen.getByLabelText('Pytanie 2'), 'Na której warstwie ISO/OSI działa IP?');

    await user.click(screen.getByRole('button', { name: /Zatwierdź talię fiszek/i }));

    expect(
      await screen.findByText(/każda rozpoczęta fiszka ma uzupełnione zarówno pytanie, jak i odpowiedź/i),
    ).toBeInTheDocument();
    expect(decksApi.createDeck).not.toHaveBeenCalled();
  });

  it('powinien pozwalać dodawać nowe fiszki i poprawnie wysłać formularz do API', async () => {
    const user = userEvent.setup();
    const mockCreatedDeck: DeckDetailsResponse = {
      id: 'new-deck-1',
      title: 'Sieci Komputerowe',
      description: null,
      isPublic: true,
      defaultMode: 'FLASHCARDS',
      defaultTimeLimitSeconds: 30,
      authorId: 'u1',
      createdAt: '2026-11-20T12:00:00.000Z',
      updatedAt: '2026-11-20T12:00:00.000Z',
      flashcards: [],
    };

    vi.mocked(decksApi.createDeck).mockResolvedValueOnce(mockCreatedDeck);

    renderComponent();

    await user.type(screen.getByLabelText('Tytuł talii'), 'Sieci Komputerowe');
    await user.type(screen.getByLabelText('Pytanie 1'), 'Port HTTP?');
    await user.type(screen.getByLabelText('Odpowiedź 1'), '80');

    // Dodanie drugiej fiszki
    await user.click(screen.getByRole('button', { name: /\+ Dodaj fiszkę/i }));
    await user.type(screen.getByLabelText('Pytanie 2'), 'Port HTTPS?');
    await user.type(screen.getByLabelText('Odpowiedź 2'), '443');

    await user.click(screen.getByRole('button', { name: /Zatwierdź talię fiszek/i }));

    await waitFor(() => {
      expect(decksApi.createDeck).toHaveBeenCalledWith({
        title: 'Sieci Komputerowe',
        description: undefined,
        isPublic: true,
        flashcards: [
          { frontText: 'Port HTTP?', backText: '80', hint: undefined },
          { frontText: 'Port HTTPS?', backText: '443', hint: undefined },
        ],
      });
    });

    expect(
      await screen.findByText(/Talia "Sieci Komputerowe" z 2 fiszkami została pomyślnie zapisana/i),
    ).toBeInTheDocument();
  });
});