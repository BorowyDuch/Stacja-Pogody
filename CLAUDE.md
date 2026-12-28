# Stacja Pogody Widełka: audyt i przekazanie projektu

Dokument podsumowuje pracę z czatu z Claude z 27–28 grudnia 2026. Claude Code w VS Code ma na jego podstawie kontynuować projekt.

- Repo: https://github.com/BorowyDuch/Stacja-Pogody
- Właściciel: Mirosław
- Środowisko: Windows 11, VS Code z Claude

## Zasady dla Claude

- Odpowiadaj po polsku, temperatury podawaj w °C.
- Nie wpisuj kluczy, haseł ani tokenów do plików. Nie przywracaj klucza OpenWeather.
- Nie rób `git commit` ani `git push` bez zgody użytkownika.
- Zachowaj prosty układ: czysty HTML, CSS i JavaScript bez frameworków, Python tylko z biblioteką standardową.
- Nazwy w kodzie i komentarze są po polsku. Trzymaj się tego stylu.
- Dane z API wstawiaj do strony przez `textContent`, nie `innerHTML`.
- Nie nazywaj alertów na stronie ostrzeżeniami IMGW. To własne reguły liczone z prognozy.

## Stan na 28 grudnia 2026

**Nowa wersja nie jest jeszcze na GitHubie.** Ostatni commit w repo to `acb2c8d` z 8 lutego 2026. Nowe pliki są w archiwum `Stacja-Pogody-etap1.zip`, przekazanym na czacie.

Zanim zaczniesz zmiany, sprawdź, którą wersję masz na dysku:

- **stara**: w `pogoda.py` jest `while True` i `API_KEY`, istnieje `wynik_pogoda.json`
- **nowa**: w `pogoda.py` jest funkcja `uzupelnij`, a w `script.js` adres `api.open-meteo.com`

Jeśli jest stara, poproś użytkownika o rozpakowanie archiwum. Nie pisz tych plików od nowa.

## Audyt starej wersji

| Nr | Problem | Waga | Stan w nowej wersji |
|---|---|---|---|
| 1 | Klucz OpenWeather wpisany w `pogoda.py` w publicznym repo | krytyczna | Usunięty z kodu, **nadal w historii Gita**. Użytkownik musi go unieważnić |
| 2 | `while True` w skrypcie uruchamianym przez GitHub Actions: zadanie nigdy się nie kończy | wysoka | Naprawione, skrypt działa raz i kończy pracę |
| 3 | Dane nieaktualizowane od 8 lutego 2026, strona tego nie sygnalizuje | wysoka | Naprawione, jest godzina odczytu i ostrzeżenie po 60 minutach |
| 4 | Workflow bez jawnego `permissions: contents: write` | średnia | Naprawione |
| 5 | Strona czeka na jakość powietrza i imieniny, których skrypt nie zapisuje | średnia | Naprawione |
| 6 | Alert o gołoledzi przy każdej temperaturze ≤ 0°C | średnia | Naprawione, liczą się marznące opady albo deszcz połączony z mrozem |
| 7 | Mgła, burza i śnieg powyżej zera z ikoną słońca | średnia | Naprawione, ikony według kodów WMO |
| 8 | Boże Ciało 2027 z datą 20 maja, brak Wigilii i Zielonych Świątek | średnia | Naprawione (27 maja), daty do 2035 roku |
| 9 | Faza księżyca „Przybywający sierpień”, brak ostatniej kwadry | niska | Naprawione |
| 10 | Miasta i `historia.json` nieużywane na stronie, w danych brak Gorzowa Wlkp. | niska | Naprawione |
| 11 | Ponad 200 commitów w historii, głównie automatycznych, co 10 minut | niska | Teraz najwyżej jeden automatyczny commit dziennie. Stare zostają |
| 12 | Zapytania do OpenWeather przez `http://` | niska | Naprawione, tylko HTTPS |

## Architektura nowej wersji

| Plik | Rola |
|---|---|
| `index.html` | Struktura strony |
| `style.css` | Wygląd, układ na telefon i komputer (próg 860 px) |
| `script.js` | Pobiera pogodę, powietrze i miasta z Open-Meteo, liczy alerty, rysuje wykres SVG |
| `pogoda.py` | Raz dziennie dopisuje zakończone dni do `historia.json`, uzupełnia luki do 92 dni wstecz |
| `historia.json` | Archiwum: `{"RRRR-MM-DD": {"min", "max", "opady", "porywy"}}`. Startuje puste |
| `dane.json` | Imieniny, klucz `MM-DD`, komplet 366 dni |
| `holidays.json` | Święta ustawowo wolne 2026–2035, klucz `RRRR-MM-DD` |
| `.github/workflows/pogoda.yml` | Uruchamia `pogoda.py` codziennie o 3:17 UTC i zapisuje archiwum |

Kluczowe decyzje:

- **Przeglądarka pobiera pogodę bezpośrednio z Open-Meteo.** Dzięki temu nie ma klucza API ani częstych commitów, a dane są świeże także wtedy, gdy workflow nie działa.
- **Ostatni udany odczyt jest w `localStorage`**, więc przy braku sieci otwarta strona pokazuje poprzednie dane.
- **Czas jest zawsze w strefie `Europe/Warsaw`**, a API zwraca znaczniki `unixtime`.
- **Karta rekordów pojawia się od 7 dni w archiwum.**
- Współrzędne Widełki: 50.2008, 21.8739.

## Co sprawdzono

Test w Chromium na **danych testowych**: szerokości 375 i 1200 px, praca bez sieci z zapisanymi danymi i bez nich, alerty, wykres z luką w danych, brak błędów JavaScript i przewijania w bok. Osobno sprawdzono logikę uzupełniania archiwum.

**Niesprawdzone:**

- połączenie z prawdziwym API Open-Meteo (środowisko czatu go nie dopuszczało; parametry pogody porównano z dokumentacją)
- działanie workflow na GitHubie
- czy i pod jakim adresem działa GitHub Pages
- poprawność samych imienin w `dane.json` (sprawdzono tylko, czy jest każdy dzień)

## Do zrobienia teraz

- [ ] Unieważnić stary klucz w panelu OpenWeather (robi to użytkownik)
- [ ] Zatrzymać starego `pogoda.py`, jeśli gdzieś jeszcze działa
- [ ] Rozpakować `Stacja-Pogody-etap1.zip` do katalogu repo, nadpisując pliki
- [ ] Usunąć `wynik_pogoda.json`
- [ ] Sprawdzić stronę lokalnie na prawdziwych danych
- [ ] Zatwierdzić i wysłać zmiany
- [ ] Na GitHubie uruchomić Actions → „Archiwum pogody Widełka” → Run workflow
- [ ] Sprawdzić, czy `historia.json` się wypełnił i czy widać kartę rekordów

Polecenia w terminalu VS Code (PowerShell), w katalogu repo:

```powershell
git rm wynik_pogoda.json
py -m http.server 8000
# podgląd: http://localhost:8000, Ctrl+C kończy
git add -A
git commit -m "Nowa wersja stacji"
git push
```

Strony nie otwieraj dwuklikiem w `index.html`, bo przeglądarka zablokuje wtedy wczytanie plików JSON.

## Plan dalszych etapów

1. **Ostrzeżenia IMGW** meteo i hydro dla powiatu kolbuszowskiego. Najpierw sprawdź, czy API IMGW pozwala na pobieranie z przeglądarki. Jeśli nie, pobieraj je przez GitHub Actions albo VPS.
2. **Pełna praca offline** (service worker). Potem powiadomienia o mrozie i burzy, które wymagają serwera.
3. **Archiwum w SQLite na VPS**: średnie miesięczne, porównanie rok do roku, małe API dla strony.
4. **Własny czujnik**, np. ESP32 z BME280. Dopiero wtedy będą to pomiary z Widełki, a nie wartości z modeli.

## Ograniczenia

- Dane pochodzą z modeli pogodowych, nie z pomiaru na miejscu. Rekordy też.
- Bezpłatne API Open-Meteo jest do użytku niekomercyjnego. Źródło (CC BY 4.0) musi zostać w stopce.
- `holidays.json` trzeba uzupełnić przed 2036 rokiem.
