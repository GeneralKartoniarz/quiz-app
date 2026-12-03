# Strategia i Dokumentacja Testowania Systemu (Quizinger)


## 1. Architektura testów

W projekcie przyjęto czterowarstwowy model weryfikacji oprogramowania, zapewniający izolację logiki biznesowej, poprawność kontraktów sieciowych, wydajność pod obciążeniem oraz walidację pełnych przepływów użytkownika w przeglądarce:

| Warstwa testów | Narzędzie / Silnik | Lokalizacja w repozytorium | Zakres weryfikacji |
| :--- | :--- | :--- | :--- |
| **Testy jednostkowe** | Vitest | `apps/server/src/**/*.spec.ts` | Izolowana logika biznesowa serwisów, generowanie kodów PIN, algorytm punktacji, obsługa wyjątków domenowych. |
| **Testy integracyjne** | Vitest + Supertest | `apps/server/test/*.e2e-spec.ts` | Warstwa kontrolerów HTTP, walidacja obiektów DTO, autoryzacja `JwtAuthGuard`, kody odpowiedzi HTTP (`200`, `201`, `400`, `404`). |
| **Testy komponentów** | Vitest + React Testing Library + JSDOM | `apps/web/src/**/*.spec.tsx` | Renderowanie komponentów React, obsługa formularzy, walidacja po stronie klienta, stany ładowania i błędów, mockowanie zapytań API. |
| **Testy wydajnościowe** | Grafana k6 | `tests/performance/arenaLoadTest.js` | Symulacja równoległego ruchu do 100 wirtualnych użytkowników, pomiar opóźnień `p(95)` oraz przepustowości. |
| **Testy End-to-End** | Playwright (Chromium) | `tests/e2e/flashcardsFlow.spec.ts` | Weryfikacja pełnych ścieżek użytkownika (User Journeys) w rzeczywistej przeglądarce z aktywną bazą danych PostgreSQL. |

---

## 2. Instrukcja Uruchamiania Testów

Wszystkie polecenia należy wywoływać z poziomu głównego katalogu monorepo (`quiz-app`).

### 2.1. Backend – Testy jednostkowe oraz integracyjne (Vitest + Supertest)
Testy backendowe nie wymagają uruchamiania zewnętrznego serwera ani bazy danych (warstwa `PrismaService` jest zamockowana).

```powershell
# Uruchomienie testów jednostkowych serwisów (apps/server/src/)
npm test -w apps/server

# Uruchomienie testów integracyjnych REST API (apps/server/test/)
npm run test:e2e -w apps/server
```

### 2.2. Frontend – Testy komponentów interfejsu użytkownika (Vitest + JSDOM)
Testy komponentów wykonywane są w izolowanym środowisku DOM bez konieczności uruchamiania warstwy serwerowej.

```powershell
# Jednorazowe uruchomienie wszystkich testów komponentów UI
npm test -w apps/web

# Uruchomienie w trybie obserwacji (Watch Mode) podczas dewelopmentu
npm run test:watch -w apps/web
```

### 2.3. Testy wydajnościowe (Grafana k6)
Testy obciążeniowe wymagają uruchomionej instancji serwera backendowego (`http://localhost:3000`) połączonego z bazą PostgreSQL.

1. W pierwszym terminalu uruchom serwer aplikacji:
```powershell
npm run start:dev -w apps/server
```

2. W drugim terminalu wykonaj scenariusz obciążeniowy:
```powershell
k6 run tests/performance/arenaLoadTest.js
```

**Kryteria akceptacji (Thresholds) zdefiniowane w skrypcie k6:**
* `http_req_duration`: `p(95) < 250 ms` (95% zapytań musi zostać obsłużonych poniżej 250 ms).
* `http_req_failed`: `rate < 0.01` (odsetek nieoczekiwanych błędów poniżej 1%).

### 2.4. Testy End-to-End i Akceptacyjne (Playwright)
Testy E2E weryfikują pełny stos technologiczny (Frontend + Backend + Baza Danych).

1. Uruchom równolegle backend oraz frontend w osobnych terminalach:
```powershell
# Terminal 1 – Backend (port 3000)
npm run start:dev -w apps/server

# Terminal 2 – Frontend (port 5173)
npm run dev -w apps/web
```

2. W trzecim terminalu uruchom pakiet testów Playwright:
```powershell
# Wykonanie testów w trybie headless (Chromium)
npx playwright test

# Otwarcie interaktywnego raportu HTML z wynikami i zrzutami ekranu
npx playwright show-report
```

---

## 3. Wykaz Zaimplementowanych Scenariuszy Testowych

### 3.1. Backend (`apps/server`)
* **`ArenaService` (`src/arena/arenaService.spec.ts`):**
  * Poprawne tworzenie sesji gry z generowaniem unikalnego 6-cyfrowego kodu PIN oraz konwersją fiszek na pytania wielokrotnego wyboru.
  * Rzucanie wyjątków domenowych: `NotFoundException` (brak talii), `ForbiddenException` (próba uruchomienia cudzej prywatnej talii), `BadRequestException` (talia zawierająca mniej niż 2 fiszki).
  * Zarządzanie lobby: dołączanie graczy, blokowanie duplikatów pseudonimów (bez względu na wielkość liter), blokada uruchomienia rozgrywki przez gracza niebędącego hostem.
  * Algorytm punktacji: przyznawanie od 500 do 1000 punktów w zależności od czasu reakcji za poprawną odpowiedź oraz 0 punktów za odpowiedź błędną.
* **`ArenaController` (`test/arena.e2e-spec.ts`):**
  * `POST /arena` – tworzenie pokoju (weryfikacja statusu `201 Created` oraz formatu zwracanego kodu PIN).
  * `POST /arena` – odrzucenie nieprawidłowego identyfikatora UUID przez `ValidationPipe` (`400 Bad Request`).
  * `GET /arena/:pinCode` – obsługa zapytania o nieistniejący pokój (`404 Not Found`).
  * `GET /arena/:pinCode/leaderboard` – pobieranie i sortowanie tabeli wyników (`200 OK`).

### 3.2. Frontend (`apps/web`)
* **`Profile` (`src/pages/Profile/Profile.spec.tsx`):**
  * Renderowanie formularza logowania dla niezalogowanego użytkownika oraz przełączanie zakładek *Logowanie / Rejestracja*.
  * Pełny przepływ logowania zakończony pobraniem i wyświetleniem danych profilu (`/auth/me`).
  * Obsługa i prezentacja komunikatów błędów przy niepoprawnych danych uwierzytelniających.
* **`FlashcardsLearn` (`src/pages/Deck/FlashcardsLearn/FlashcardLearn.spec.tsx` – 2 przypadki):**
  * Wczytanie zestawu fiszek, odwracanie kart, oznaczanie kart jako zapamiętanych oraz przejście do ekranu podsumowania sesji.
  * Wyświetlenie widoku błędu w przypadku niedostępności talii w API.
* **`DeckCreate` (`src/pages/Deck/Create/DeckCreate.spec.tsx`):**
  * Blokada zapisu talii dla niezalogowanego użytkownika z przekierowaniem do ekranu logowania.
  * Walidacja pustego tytułu talii oraz wykrywanie częściowo wypełnionych fiszek (brak pytania lub odpowiedzi).
  * Dynamiczne dodawanie kolejnych fiszek i wysyłka ustrukturyzowanego obiektu do `createDeck()`.

### 3.3. Testy Akceptacyjne E2E (`tests/e2e/flashcardsFlow.spec.ts`)
* **UAT-01:** Rejestracja nowego użytkownika w przeglądarce i automatyczne nawiązanie sesji na ekranie profilu.
* **UAT-02:** Weryfikacja dostępności strony głównej i poprawnego pobierania publicznych zestawów fiszek.
* **UAT-03:** Utworzenie nowej talii fiszek w kreatorze (`/stworz`), zapisanie jej w bazie danych PostgreSQL oraz przerobienie materiału w trybie nauki (`/Deck/FlashcardsLearn`).

---

## 4. Plan Dalszego Rozwoju Pokrycia Testowego 

Wraz z rozbudową warstwy interfejsu użytkownika oraz wdrożeniem modułu **Arena** na froncie, zaplanowano następujące rozszerzenia pakietu testowego:

### 4.1. Testy komponentów UI dla modułu Arena (`apps/web`)
Po zaimplementowaniu widoków lobby oraz rozgrywki na żywo należy utworzyć zestaw testów w React Testing Library (`ArenaJoin.spec.tsx` / `ArenaRoom.spec.tsx`):
* **Walidacja formularza dołączania:** sprawdzenie blokady przycisku dołączenia przy kodzie PIN krótszym niż 6 cyfr lub pustym pseudonimie gracza.
* **Obsługa zdarzeń sieciowych:** symulacja komunikatów błędów zwracanych przez bramkę WebSocket / REST API (np. zajęty pseudonim w pokoju, pokój w trakcie gry, wygasły kod PIN).
* **Renderowanie widoku pytania:** weryfikacja blokady przycisków odpowiedzi po wysłaniu wyboru przez gracza oraz poprawnego wyświetlania licznika czasu.

### 4.2. Wielokontekstowe testy E2E dla trybu Multiplayer (`tests/e2e/arenaMultiplayer.spec.ts`)
Z wykorzystaniem mechanizmu `browser.newContext()` w Playwright należy zautomatyzować pełną rozgrywkę w czasie rzeczywistym:
* **Kontekst A (Host):** logowanie, wybór talii, utworzenie pokoju Areny i odczytanie wygenerowanego kodu PIN z ekranu lobby.
* **Kontekst B (Gracz):** wejście na stronę główną, wpisanie kodu PIN oraz pseudonimu, dołączenie do pokoju.
* **Synchronizacja WebSocket (`Socket.IO`):** weryfikacja natychmiastowego pojawienia się gracza na liście u hosta, rozpoczęcie gry, udzielenie odpowiedzi przez gracza oraz weryfikacja końcowej tabeli wyników (podium).

### 4.3. Automatyzacja w procesie CI/CD
Docelowo uruchamianie testów jednostkowych, integracyjnych oraz komponentów UI powinno zostać wpięte jako obowiązkowy krok w potoku GitHub Actions przy każdym `Pull Request` do gałęzi `main`, blokując scalanie zmian w przypadku regresji.