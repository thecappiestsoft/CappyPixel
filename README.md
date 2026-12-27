# CappyPixel

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [CappyPixel na CappySoft.pl](https://cappysoft.pl/2026/12/19/cappypixel/)

Edytor pixel artu, animacji 2D i animacji postaci z głębią 3D. © 2026 [CappySoft.pl](https://cappysoft.pl), licencja [MIT](LICENSE).

**[Otwórz CappyPixel w przeglądarce](https://app.cappysoft.pl/CappyPixel/)** · **[Instrukcja ze zrzutami i nagraniami](https://app.cappysoft.pl/CappyPixel/pomoc/)**

![CappyPixel: kapibara ze szkieletem w trybie Ruch 3D](zrzut-kapixel.png)

## Uruchomienie

| Polecenie | Co robi |
| --- | --- |
| `npm install` | instaluje biblioteki |
| `npm run dev` | wersja w przeglądarce z podglądem zmian |
| `npm test` | testy silnika |
| `npm run build` | gotowa strona w `dist/` (można wgrać do dowolnego podfolderu) |
| `npm run desktop` | program na komputer bez pakowania |
| `npm run dist` | paczki dla bieżącego systemu w `release/` |

`npm run dist` uruchamiaj w folderze o krótkiej ścieżce: kreator instalatora nie obsługuje ścieżek dłuższych niż 260 znaków.

## Wydania na Windows, macOS i Linux

`.github/workflows/build.yml` buduje wszystkie wersje na GitHubie. Uruchom go ręcznie w zakładce Actions albo wypchnij tag, na przykład `v0.1.0`: wtedy powstanie też szkic wydania z gotowymi plikami.

Paczki nie mają płatnych certyfikatów, więc Windows i macOS pokażą ostrzeżenie przy pierwszym uruchomieniu.

## Strona

`.github/workflows/pages.yml` testuje, buduje i publikuje wersję przeglądarkową po każdym wypchnięciu na `main`. Najlepiej ustawić w Settings → Pages źródło „GitHub Actions”; wtedy GitHub nie publikuje dodatkowo surowych plików z gałęzi.

## Budowa

- `src/core/`: silnik bez interfejsu. Raster, projekt i zapis, szkielet (FK i IK), renderer wokselowy, eksport (PNG, GIF, ZIP, JSON).
- `src/store.ts`: stan i historia. Każda zmiana projektu przechodzi przez `commit()`.
- `src/actions.ts`: polecenia. Menu, skróty i wyszukiwarka korzystają z jednej listy `COMMANDS`.
- `src/panels/`, `src/ui/`: panele i dokowanie. Nowy panel dopisz do `PANELS` w `src/ui/dock.ts`.
- `src/core/effects.ts`: efekty i światło, liczone przy wyświetlaniu i eksporcie. Nowy efekt dopisz do `FX`.
- `src/i18n/`: wersja angielska. Teksty w kodzie są po polsku, a `en.ts` zawiera tłumaczenia. Test `tests/i18n.test.ts` wskaże brakujące.
- `src/core/cut.ts`, `src/core/filters.ts`: automatyczny podział rysunku na części i filtry pixel-art.
- `src/ui/Guide.tsx`: ekran startowy i przewodnik krok po kroku.
- `public/pomoc/`: instrukcja użytkownika. Zrzuty i nagrania odtwarza `tools/instrukcja/nagraj.mjs`, a składa `zloz.py` (wymaga Pythona z Pillow).
- `electron/`: okno programu na Windows, macOS i Linux.
- `logo/`: warianty logo. `node logo/generate.mjs` odtwarza pliki SVG i ikonę programu.

## Format pliku `.cappypixel`

JSON spakowany gzipem, z polem `version`. Migracje starszych wersji dopisz do `MIGRATIONS` w `src/core/project.ts`.

## Dostępność

Stan dostępności (WCAG 2.2 AA) opisuje [DOSTEPNOSC.md](DOSTEPNOSC.md).
