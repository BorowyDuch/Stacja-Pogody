# Stacja Pogody Widełka

Strona z pogodą dla Widełki (Podkarpackie): warunki bieżące, alerty, prognoza godzinowa i 7-dniowa, jakość powietrza, wykres temperatury, rekordy, imieniny, święta i miasta wojewódzkie.

## Jak to działa

- `index.html`, `style.css`, `script.js`: strona. Przeglądarka pobiera pogodę bezpośrednio z [Open-Meteo](https://open-meteo.com/), bez klucza API, i odświeża ją co 15 minut.
- `pogoda.py`: raz dziennie dopisuje zakończone dni do `historia.json`. Uruchamia go `.github/workflows/pogoda.yml`.
- `dane.json`: imieniny. `holidays.json`: święta ustawowo wolne na lata 2026–2035.

## Uruchomienie lokalne

```bash
python3 -m http.server 8000
```

Następnie otwórz http://localhost:8000. Archiwum uzupełnisz poleceniem `python3 pogoda.py`.

## Uwagi

- Dane pochodzą z modeli pogodowych, nie z fizycznego czujnika.
- Alerty to proste reguły liczone z prognozy, a nie ostrzeżenia IMGW.
- Dane pogodowe: Open-Meteo, licencja CC BY 4.0. Bezpłatne API jest przeznaczone do użytku niekomercyjnego.
