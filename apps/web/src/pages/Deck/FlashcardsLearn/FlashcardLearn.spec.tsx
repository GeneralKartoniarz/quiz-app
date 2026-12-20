import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { DeckDetailsResponse } from '@quiz-app/shared-types';
import { FlashcardsLearn } from './FlashcardsLearn';
import * as decksApi from '../../../api/decks';

vi.mock('../../../api/decks', () => ({
  getDeckById: vi.fn(),
  getPublicDecks: vi.fn(),
  getMyDecks: vi.fn(),
}));

vi.mock('../../../api/auth', () => ({
  getStoredToken: vi.fn(() => null),
}));

describe('FlashcardsLearn Component (Tryb Nauki Fiszek)', () => {
   const sampleDeck: DeckDetailsResponse = {
    id: 'deck-123',
    title: 'Systemy Wbudowane - RTOS',
    description: 'FreeRTOS, STM32',
    isPublic: true,
    defaultMode: 'FLASHCARDS',
    defaultTimeLimitSeconds: 30,
    authorId: 'u1',
    createdAt: '2026-11-20T12:00:00.000Z',
    updatedAt: '2026-11-20T12:00:00.000Z',
    flashcards: [
      {
        id: 'f1',
        frontText: 'Co to jest semafor binarny?',
        backText: 'Mechanizm synchronizacji zadań o dwóch stanach (0/1).',
        hint: 'Synchronizacja',
        distractors: [],
        timeLimitSeconds: null,
        deckId: 'deck-123',
        createdAt: '2026-11-20T12:00:00.000Z',
        updatedAt: '2026-11-20T12:00:00.000Z',
      },
      {
        id: 'f2',
        frontText: 'Co oznacza skrót ISR?',
        backText: 'Interrupt Service Routine',
        hint: null,
        distractors: [],
        timeLimitSeconds: null,
        deckId: 'deck-123',
        createdAt: '2026-11-20T12:00:00.000Z',
        updatedAt: '2026-11-20T12:00:00.000Z',
      },
    ],
  };


  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderWithRouter = (deckId = 'deck-123') =>
    render(
      <MemoryRouter initialEntries={[`/fiszki/${deckId}`]}>
        <Routes>
          <Route path="/fiszki/:id" element={<FlashcardsLearn />} />
        </Routes>
      </MemoryRouter>,
    );

  it('powinien wczytać talię, wyświetlić pierwszą fiszkę i pozwolić przejść przez całą sesję nauki', async () => {
    const user = userEvent.setup();
    vi.mocked(decksApi.getDeckById).mockResolvedValueOnce(sampleDeck);

    renderWithRouter();

    expect(await screen.findByText('Systemy Wbudowane - RTOS')).toBeInTheDocument();
    expect(screen.getByText('Co to jest semafor binarny?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Odwróć kartę/i }));
    expect(screen.getByRole('button', { name: /Pokaż pytanie/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Pamiętam/i }));
    expect(await screen.findByText('Co oznacza skrót ISR?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Pamiętam/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Gratulacje!/i })).toBeInTheDocument();
    });
  });

  it('powinien wyświetlić komunikat błędu, gdy nie uda się pobrać talii', async () => {
    vi.mocked(decksApi.getDeckById).mockRejectedValueOnce(new Error('Talia nie istnieje'));

    renderWithRouter('bad-id');

    expect(await screen.findByText(/Błąd wczytywania talii/i)).toBeInTheDocument();
    expect(screen.getByText(/Talia nie istnieje/i)).toBeInTheDocument();
  });
});