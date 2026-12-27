# Dostępność: CappyPixel

Cel: WCAG 2.2, poziom AA. Wzorzec: cappy-a11y v1.
Ostatni przegląd: 2026-12-27 (axe-core w Chrome, skrypt przechodzący ekran startowy klawiszem Tab, szerokość 320 px czyli powiększenie 400%).

Czytnik ekranu (NVDA) i test ręczny: jeszcze nie wykonane.

Błędy WCAG w axe przed i po poprawkach: 690 → 0. Liczone łącznie na 76 ekranach, po polsku i angielsku, przy 1280 i 320 px. Test automatyczny wykrywa tylko część problemów.

## Spełnione

- [x] Jest link „Przejdź do treści” (2.4.1), główny obszar strony, nagłówek główny (1.3.1)
- [x] Język strony zmienia się razem z PL/EN (3.1.1)
- [x] Klawisz Tab w oknie startowym przechodzi przez 8 elementów i wraca na początek. Każdy ma nazwę (2.1.1, 2.1.2, 4.1.2)
- [x] Sprawdzone okno ma nazwę, przejmuje fokus, zamyka się klawiszem Esc, oddaje fokus przyciskowi (2.4.3, 4.1.2)
- [x] Wskaźnik z klawiatury: na obszarze rysowania Enter go włącza, strzałki prowadzą, spacja przytrzymuje, więc da się rysować i przeciągać bez myszy (2.1.1, 2.5.7). Krok to jeden piksel
- [x] Panel zamyka też klawisz Delete na jego karcie, a karta nie ma już przycisku w przycisku (4.1.2)
- [x] Górne menu mieści się na 320 px
- [x] Klawiatura na dalszych ekranach: skrypt przeszedł klawiszem Tab 17 ekranów. Nigdzie się nie zaciął, a każdy element ma nazwę (2.1.1, 2.1.2, 4.1.2)
- [x] Okna: Esc zamyka wszystkie sprawdzone okna (4) (2.1.2)
- [x] „Rysuj po współrzędnych” (Shift+P): wpisujesz punkty, na przykład 2,3 10,3, i dostajesz linię, prostokąt, elipsę albo wypełnienie bez prowadzenia wskaźnika (2.1.1)
- [x] Wskaźnik z klawiatury podaje numer piksela, a Home, End, Page Up i Page Down skaczą do krawędzi

## Do zrobienia

- [ ] Test z NVDA i ręczny test klawiaturą.

## Znane ograniczenia

- Swobodne rysowanie wskaźnikiem z klawiatury jest wolniejsze niż myszą. Szybsze jest „Rysuj po współrzędnych”.

## Zgłaszanie problemów

Problemy z dostępnością: zakładka Issues w tym repozytorium albo kontakt przez cappysoft.pl.
