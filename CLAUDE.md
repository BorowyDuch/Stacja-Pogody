# Stacja Pogody Widełka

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

## Stan projektu — 28 grudnia 2026

Archiwum zawiera 92 dni (27.09–27.12.2026), więc spełnia próg 7 dni wymagany do wyświetlenia karty rekordów. Bieżąca pogoda nie zależy od archiwum.

### Zrobione

- Zastąpiono OpenWeather przez Open-Meteo bez klucza API. Usunięto `wynik_pogoda.json` i ciągłą pętlę w Pythonie.
- Strona odświeża dane co 15 minut, pokazuje czas odczytu i ostrzega po 60 minutach. Dodano prognozę godzinową i 7-dniową, wykres temperatury, jakość powietrza i porównanie miast wojewódzkich.
- Dodano wyszukiwarkę polskich miejscowości (Open-Meteo i GUGiK) z filtrowaniem po regionie po przecinku.
- Poprawiono ikony według kodów WMO, regułę gołoledzi, fazy Księżyca i kalendarz świąt.
- Skonfigurowano codzienne i ręczne uruchamianie archiwizacji w GitHub Actions. Workflow ma uprawnienie `contents: write` i tworzy commit tylko po zmianie archiwum.

### Do zrobienia

- [ ] **Bezpieczeństwo:** potwierdzić unieważnienie starego klucza w panelu OpenWeather. Klucz usunięto z kodu, ale pozostał w historii Git. Sprawdzić, czy gdzieś nadal działa stary skrypt, i w razie potrzeby go zatrzymać.
- [ ] Sprawdzić stronę na rzeczywistych danych Open-Meteo: pogodę, jakość powietrza i miasta.
- [ ] W GitHub Actions sprawdzić ostatni przebieg „Archiwum pogody Widełka”. Jeśli brak udanego przebiegu, użyć „Run workflow”. Zweryfikować wpisy w `historia.json` na `main` i widoczność rekordów po zebraniu 7 dni.
- [ ] Potwierdzić adres GitHub Pages i sprawdzić, czy opublikowana strona wczytuje pliki JSON.
- [ ] Zweryfikować imieniny w `dane.json` — sprawdzono kompletność dat, nie przypisanie imion.

## Architektura

| Plik | Rola |
|---|---|
| `index.html` | Struktura strony |
| `style.css` | Wygląd, układ na telefon i komputer (próg 860 px) |
| `script.js` | Pobiera pogodę, powietrze i miasta z Open-Meteo, liczy alerty, rysuje wykres SVG |
| `pogoda.py` | Raz dziennie dopisuje zakończone dni do `historia.json`, uzupełnia luki do 92 dni wstecz |
| `historia.json` | Archiwum: `{"RRRR-MM-DD": {"min", "max", "opady", "porywy"}}` |
| `dane.json` | Imieniny, klucz `MM-DD`, komplet 366 dni |
| `holidays.json` | Święta ustawowo wolne 2026–2035, klucz `RRRR-MM-DD` |
| `.github/workflows/pogoda.yml` | Uruchamia `pogoda.py` codziennie o 3:17 UTC i zapisuje archiwum |

Kluczowe decyzje:

- **Przeglądarka pobiera pogodę bezpośrednio z Open-Meteo.** Dzięki temu nie ma klucza API ani częstych commitów, a dane są świeże także wtedy, gdy workflow nie działa.
- **Ostatni udany odczyt jest w `localStorage`**, więc przy braku sieci otwarta strona pokazuje poprzednie dane.
- **Czas jest zawsze w strefie `Europe/Warsaw`**, a API zwraca znaczniki `unixtime`.
- Współrzędne Widełki: 50.2008, 21.8739.

## Dotychczasowe testy

Test w Chromium na **danych testowych**: szerokości 375 i 1200 px, praca bez sieci z zapisanymi danymi i bez nich, alerty, wykres z luką w danych, brak błędów JavaScript i przewijania w bok. Osobno sprawdzono logikę uzupełniania archiwum.

## Podgląd lokalny (PowerShell)

W katalogu repozytorium uruchom `py -m http.server 8000` i otwórz http://localhost:8000. Użyj HTTP zamiast otwierania pliku HTML bezpośrednio, aby przeglądarka mogła pobrać lokalne pliki JSON. Serwer zatrzymasz przez Ctrl+C.

## Plan dalszych etapów

1. **Ostrzeżenia IMGW** meteo i hydro dla powiatu kolbuszowskiego. Najpierw sprawdź, czy API IMGW pozwala na pobieranie z przeglądarki. Jeśli nie, pobieraj je przez GitHub Actions albo VPS.
2. **Pełna praca offline** (service worker). Potem powiadomienia o mrozie i burzy, które wymagają serwera.
3. **Archiwum w SQLite na VPS**: średnie miesięczne, porównanie rok do roku, małe API dla strony.
4. **Własny czujnik**, np. ESP32 z BME280. Dopiero wtedy będą to pomiary z Widełki, a nie wartości z modeli.

## Ograniczenia

- Dane pochodzą z modeli pogodowych, nie z pomiaru na miejscu. Rekordy też.
- Bezpłatne API Open-Meteo jest do użytku niekomercyjnego. Źródło (CC BY 4.0) musi zostać w stopce.
- `holidays.json` trzeba uzupełnić przed 2036 rokiem.
