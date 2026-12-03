import { test, expect } from '@playwright/test';

test.describe('Scenariusze E2E (UAT) - Pełny przepływ użytkownika', () => {
  const uniqueId = Date.now();
  const testEmail = `student_${uniqueId}@agh.edu.pl`;
  const testUsername = `Student_${uniqueId.toString().slice(-5)}`;
  const testPassword = 'BezpieczneHaslo123!';
  const deckTitle = `Talia E2E ${uniqueId}`;

  test('UAT-01: Rejestracja nowego konta i weryfikacja sesji profilu', async ({ page }) => {
    await page.goto('/profile');

    await page.getByRole('button', { name: 'Rejestracja' }).click();

    await page.getByLabel('Adres e-mail').fill(testEmail);
    await page.getByLabel('Nazwa użytkownika').fill(testUsername);
    await page.getByLabel('Hasło').fill(testPassword);

    await page.getByRole('button', { name: 'Utwórz konto' }).click();

    await expect(page.getByRole('heading', { name: 'Twój Profil' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(testUsername).first()).toBeVisible();
    await expect(page.getByText(testEmail).first()).toBeVisible();
  });

  test('UAT-02: Przeglądanie strony głównej i dostępność listy talii', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('body')).not.toContainText('Nie udało się pobrać zestawów fiszek');
  });

  test('UAT-03: Utworzenie nowej talii fiszek i przerobienie jej w trybie nauki', async ({ page }) => {
    // 1. Rejestracja użytkownika w bieżącej sesji
    const localId = Date.now() + 1;
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Rejestracja' }).click();
    await page.getByLabel('Adres e-mail').fill(`creator_${localId}@agh.edu.pl`);
    await page.getByLabel('Nazwa użytkownika').fill(`Creator_${localId.toString().slice(-5)}`);
    await page.getByLabel('Hasło').fill(testPassword);
    await page.getByRole('button', { name: 'Utwórz konto' }).click();
    await expect(page.getByRole('heading', { name: 'Twój Profil' })).toBeVisible({ timeout: 10000 });

    // 2. Przejście do kreatora talii (/stworz)
    await page.goto('/stworz');
    await expect(page.getByRole('heading', { name: 'Stwórz swoją talię fiszek' })).toBeVisible();

    // Tytuł talii wewnątrz głównej zawartości strony (pomijamy wyszukiwarkę w navbarze)
    await page.locator('main input[type="text"]').first().fill(deckTitle);

    // Pola z komponentu AddFlashcard.tsx
    await page.getByPlaceholder('Wpisz treść pytania').first().fill('Protokół warstwy transportowej bezpołączeniowej?');
    await page.getByPlaceholder('Wpisz odpowiedź').first().fill('UDP');

    // Zapisanie talii w bazie danych
    await page.getByRole('button', { name: /Zatwierdź talię fiszek/i }).click();

    await expect(
      page.getByText(new RegExp(`Talia "${deckTitle}".*została pomyślnie zapisana`, 'i')),
    ).toBeVisible({ timeout: 10000 });

    // 3. Przejście do trybu nauki fiszek i opanowanie materiału
    await page.goto('/Deck/FlashcardsLearn');
    await expect(page.getByRole('button', { name: /Odwróć kartę/i })).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /Odwróć kartę/i }).click();
    await page.getByRole('button', { name: /Pamiętam/i }).click();
  });
});