## Konfiguracja bazowa
- **Adres serwera REST:** `http://localhost:3000`
- **Namespace WebSocket (Socket.IO):** `http://localhost:3000/arena`
- **CORS:** Włączony dla `http://localhost:5173` (Vite) oraz `http://localhost:8081` (Expo)
- **Format danych:** `application/json`
- **Współdzielone typy:** Paczka `@quiz-app/shared-types`

```typescript
import type {
  ArenaState,
  ArenaSessionResponse,
  CreateArenaPayload,
  ArenaPlayer,
  ArenaLeaderboardEntry,
  PublicQuizQuestion,
  JoinArenaPayload,
  SubmitAnswerPayload,
  UpdateQuestionTimePayload,
} from '@quiz-app/shared-types';
```

---

## Część 1: Endpointy REST API

| Metoda | Endpoint | Wymaga Auth | Opis | Zwracany status |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/arena` | **Tak** | Tworzy nową sesję Areny z talii fiszek/quizu i generuje 6-cyfrowy PIN | `201 Created` / `400 Bad Request` |
| `GET` | `/arena/:pinCode` | Nie | Weryfikuje istnienie pokoju po kodzie PIN i zwraca jego status | `200 OK` / `404 Not Found` |
| `GET` | `/arena/:pinCode/leaderboard` | Nie | Zwraca ranking końcowy graczy dla sesji Areny | `200 OK` / `404 Not Found` |

### 1. Utworzenie pokoju Areny – `POST /arena`

Wymaga nagłówka `Authorization: Bearer <accessToken>`. Wybrana talia musi zawierać minimum 2 fiszki.

#### Request (`CreateArenaPayload`)
```json
{
  "deckId": "e4b6c318-7b89-498b-967b-1cb81c0cb1f2",
  "timeLimitSeconds": 20
}
```

#### Response (`201 Created` – `ArenaSessionResponse`)
```json
{
  "id": "9f1c2d34-1111-2222-3333-444455556666",
  "pinCode": "482910",
  "status": "LOBBY",
  "hostId": "a1b2c3d4-0000-0000-0000-1234567890ab",
  "deckId": "e4b6c318-7b89-498b-967b-1cb81c0cb1f2",
  "deckTitle": "Wzorce Projektowe",
  "questionCount": 15,
  "createdAt": "2026-12-03T20:15:00.000Z"
}
```

### 2. Weryfikacja pokoju przed dołączeniem – `GET /arena/:pinCode`

```json
{
  "id": "9f1c2d34-1111-2222-3333-444455556666",
  "pinCode": "482910",
  "status": "LOBBY",
  "hostId": "a1b2c3d4-0000-0000-0000-1234567890ab",
  "deckId": "e4b6c318-7b89-498b-967b-1cb81c0cb1f2",
  "deckTitle": "Wzorce Projektowe",
  "questionCount": 15,
  "createdAt": "2026-12-03T20:15:00.000Z"
}
```

### 3. Ranking końcowy sesji – `GET /arena/:pinCode/leaderboard`

```json
[
  {
    "nickname": "Jamnik1",
    "score": 1871,
    "userId": "a1b2c3d4-0000-0000-0000-1234567890ab"
  },
  {
    "nickname": "Jamnik2",
    "score": 1918,
    "userId": null
  }
]
```

---

## Część 2: Zdarzenia WebSocket (Socket.IO `/arena`)

### Zdarzenia wysyłane przez klienta

| Zdarzenie | Nadawca | Payload | Opis |
| :--- | :--- | :--- | :--- |
| `joinArena` | Gracz / Host | `{ pinCode, nickname, userId? }` | Dołącza klienta do pokoju o podanym kodzie PIN. |
| `startArena` | Host | `{ pinCode }` | Zmienia status sesji na `IN_PROGRESS` i uruchamia 1. pytanie. |
| `updateQuestionTime` | Host | `{ pinCode, questionId, timeLimitSeconds }` | Zmienia limit czasu (`5–120` s) dla wybranego pytania, gdy pokój jest w stanie `LOBBY`. |
| `submitAnswer` | Gracz | `{ pinCode, questionId, selectedOptionIndex }` | Przesyła wybraną odpowiedź (0–3) w bieżącej rundzie. |
| `nextQuestion` | Host | `{ pinCode }` | Przechodzi do kolejnego pytania lub kończy sesję i zapisuje wyniki. |

### Zdarzenia rozgłaszane przez serwer

| Zdarzenie | Odbiorcy | Payload | Opis |
| :--- | :--- | :--- | :--- |
| `lobbyUpdated` | Cały pokój | `{ players: ArenaPlayer[] }` | Aktualna lista graczy w poczekalni. |
| `questionTimeUpdated` | Cały pokój | `{ questionId, timeLimitSeconds }` | Informuje klientów w poczekalni o nowym limicie czasu dla danego pytania. |
| `questionStarted` | Cały pokój | `PublicQuizQuestion` | Treść pytania i 4 warianty odpowiedzi. |
| `answerResult` | Pojedynczy gracz | `{ isCorrect, correctOptionIndex, earnedPoints, totalScore }` | Informacja zwrotna o poprawności i zdobytych punktach. |
| `roundProgress` | Cały pokój | `{ answeredCount, totalPlayers }` | Licznik graczy, którzy udzielili już odpowiedzi w bieżącej rundzie. |
| `arenaFinished` | Cały pokój | `{ leaderboard: ArenaLeaderboardEntry[] }` | Końcowe podium zapisane trwale w tabeli `ArenaScore`. |
| `arenaError` | Pojedynczy klient | `{ message: string }` | Komunikat błędu walidacji. |

---

## Przykładowe podłączenie

```typescript
import { io } from 'socket.io-client';
import type {
  PublicQuizQuestion,
  ArenaLeaderboardEntry,
} from '@quiz-app/shared-types';

const socket = io('http://localhost:3000/arena', {
  withCredentials: true,
});

socket.emit('joinArena', {
  pinCode: '213767',
  nickname: 'Jamnik',
});

socket.on('questionStarted', (question: PublicQuizQuestion) => {
  console.log('Nowe pytanie:', question.questionText, question.options);
});

socket.on('arenaFinished', (data: { leaderboard: ArenaLeaderboardEntry[] }) => {
  console.log('Podium:', data.leaderboard);
});
```
