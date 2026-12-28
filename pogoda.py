"""Dopisuje zakończone dni do historia.json (archiwum i rekordy na stronie).

Uruchamiane raz dziennie przez GitHub Actions. Nie wymaga klucza API ani
dodatkowych bibliotek. Każde uruchomienie uzupełnia luki z ostatnich 92 dni.
"""
import json
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

PLIK = Path(__file__).with_name("historia.json")
ADRES = "https://api.open-meteo.com/v1/forecast?" + urlencode({
    "latitude": 50.2008,
    "longitude": 21.8739,
    "daily": "temperature_2m_min,temperature_2m_max,precipitation_sum,wind_gusts_10m_max",
    "wind_speed_unit": "ms",
    "timezone": "Europe/Warsaw",
    "past_days": 92,
    "forecast_days": 1,
})


def pobierz(proby=3):
    for proba in range(1, proby + 1):
        try:
            with urlopen(ADRES, timeout=30) as odp:
                return json.load(odp)
        except OSError as blad:
            print(f"Próba {proba}/{proby} nieudana: {blad}")
            if proba == proby:
                raise
            time.sleep(10 * proba)


def uzupelnij(historia, dane):
    """Dodaje brakujące dni. Ostatni dzień w odpowiedzi to dziś, więc go pomija."""
    d = dane["daily"]
    dni = zip(d["time"], d["temperature_2m_min"], d["temperature_2m_max"],
              d["precipitation_sum"], d["wind_gusts_10m_max"])
    nowe = 0
    for data, tmin, tmax, opady, porywy in list(dni)[:-1]:
        if data in historia or tmin is None or tmax is None:
            continue
        historia[data] = {"min": tmin, "max": tmax, "opady": opady, "porywy": porywy}
        nowe += 1
    return nowe


def main():
    historia = json.loads(PLIK.read_text(encoding="utf-8")) if PLIK.exists() else {}
    nowe = uzupelnij(historia, pobierz())
    wiersze = [f"  {json.dumps(k)}: {json.dumps(historia[k])}" for k in sorted(historia)]
    PLIK.write_text("{\n" + ",\n".join(wiersze) + "\n}\n", encoding="utf-8")
    print(f"Dodano dni: {nowe}, razem w archiwum: {len(historia)}")


if __name__ == "__main__":
    main()
