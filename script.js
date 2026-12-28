"use strict";

// --- KONFIGURACJA ---
const STREFA = "Europe/Warsaw";
const LAT = 50.2008;
const LON = 21.8739;
const ODSWIEZANIE_MS = 15 * 60 * 1000;
const STARE_PO_MIN = 60;

const MIASTA = [
    ["Białystok", 53.13, 23.16], ["Bydgoszcz", 53.12, 18.01], ["Gdańsk", 54.35, 18.65],
    ["Gorzów Wlkp.", 52.74, 15.23], ["Katowice", 50.26, 19.02], ["Kielce", 50.87, 20.63],
    ["Kraków", 50.06, 19.94], ["Lublin", 51.25, 22.57], ["Łódź", 51.76, 19.46],
    ["Olsztyn", 53.78, 20.48], ["Opole", 50.67, 17.93], ["Poznań", 52.41, 16.93],
    ["Rzeszów", 50.04, 22.00], ["Szczecin", 53.43, 14.55], ["Toruń", 53.01, 18.60],
    ["Warszawa", 52.23, 21.01], ["Wrocław", 51.11, 17.03], ["Zielona Góra", 51.94, 15.51]
];

const WSPOLNE = `&timezone=${encodeURIComponent(STREFA)}&timeformat=unixtime`;
const URL_POGODA = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m" +
    "&hourly=temperature_2m,precipitation,precipitation_probability,weather_code,is_day,rain,wind_gusts_10m" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset" +
    "&wind_speed_unit=ms&past_days=30&forecast_days=7" + WSPOLNE;
const URL_POWIETRZE = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${LAT}&longitude=${LON}` +
    "&current=european_aqi,pm2_5,pm10" + WSPOLNE;
const URL_MIASTA = `https://api.open-meteo.com/v1/forecast?latitude=${MIASTA.map(m => m[1])}&longitude=${MIASTA.map(m => m[2])}` +
    "&current=temperature_2m,weather_code,is_day" + "&timeformat=unixtime";

// --- POMOCNICZE ---
const el = id => document.getElementById(id);
const ustaw = (id, tekst) => { el(id).textContent = tekst; };
const nowy = (tag, klasa, tekst) => {
    const e = document.createElement(tag);
    if (klasa) e.className = klasa;
    if (tekst !== undefined) e.textContent = tekst;
    return e;
};
const jest = v => v !== null && v !== undefined;
// "|| 0" zamienia -0 na 0, żeby nie pokazywać "-0°"
const calk = v => jest(v) ? String(Math.round(v) || 0).replace("-", "−") : "--";
const dzies = v => jest(v) ? (Math.round(v * 10) / 10 || 0).toLocaleString("pl-PL").replace("-", "−") : "--";
const format = (ms, opcje) => new Intl.DateTimeFormat("pl-PL", { timeZone: STREFA, ...opcje }).format(ms);
const godzina = s => format(s * 1000, { hour: "2-digit", minute: "2-digit" });
// API liczy północ każdego dnia jednym przesunięciem, więc po zmianie czasu wypada ona o 23:00 dnia poprzedniego.
// Południe zawsze trafia we właściwą datę.
const poludnie = s => (s + 12 * 3600) * 1000;
const dataISO = ms => new Intl.DateTimeFormat("en-CA", { timeZone: STREFA, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);

async function pobierz(url, signal) {
    const r = await fetch(url, { signal });
    if (!r.ok) throw new Error(`${r.status} dla ${url}`);
    return r.json();
}

// Ostatni udany odczyt zostaje w przeglądarce, żeby strona działała też bez internetu.
function zapisz(klucz, dane) {
    try { localStorage.setItem("stacja-" + klucz, JSON.stringify(dane)); } catch (e) { /* brak miejsca lub blokada */ }
}
function odczytaj(klucz) {
    try { return JSON.parse(localStorage.getItem("stacja-" + klucz)); } catch (e) { return null; }
}

// --- OPISY POGODY (kody WMO) ---
const KODY = {
    0: ["bezchmurnie", "☀️", "🌙"], 1: ["przeważnie bezchmurnie", "🌤️", "🌙"],
    2: ["częściowe zachmurzenie", "⛅", "☁️"], 3: ["pochmurno", "☁️"],
    45: ["mgła", "🌫️"], 48: ["mgła osadzająca szadź", "🌫️"],
    51: ["słaba mżawka", "🌦️", "🌧️"], 53: ["mżawka", "🌧️"], 55: ["gęsta mżawka", "🌧️"],
    56: ["słaba marznąca mżawka", "🧊"], 57: ["marznąca mżawka", "🧊"],
    61: ["słaby deszcz", "🌧️"], 63: ["deszcz", "🌧️"], 65: ["silny deszcz", "🌧️"],
    66: ["słaby marznący deszcz", "🧊"], 67: ["marznący deszcz", "🧊"],
    71: ["słabe opady śniegu", "🌨️"], 73: ["opady śniegu", "🌨️"], 75: ["silne opady śniegu", "❄️"],
    77: ["śnieg ziarnisty", "🌨️"],
    80: ["przelotny deszcz", "🌦️", "🌧️"], 81: ["przelotny deszcz", "🌧️"], 82: ["ulewa", "🌧️"],
    85: ["przelotny śnieg", "🌨️"], 86: ["silny przelotny śnieg", "❄️"],
    95: ["burza", "⛈️"], 96: ["burza z gradem", "⛈️"], 97: ["silna burza", "⛈️"], 99: ["silna burza z gradem", "⛈️"]
};
const opisKodu = kod => (KODY[kod] || ["brak opisu"])[0];
const ikonaKodu = (kod, dzien) => {
    const k = KODY[kod];
    if (!k) return "❔";
    return dzien || !k[2] ? k[1] : k[2];
};

// --- TŁO STRONY ---
// Kolory dla każdego rodzaju pogody są w style.css.
function rodzajPogody(kod) {
    if (!KODY[kod]) return "";
    if (kod <= 1) return "pogodnie";
    if (kod <= 3) return "chmury";
    if (kod <= 48) return "mgla";
    if (kod >= 95) return "burza";
    if ((kod >= 71 && kod <= 77) || kod === 85 || kod === 86) return "snieg";
    return "deszcz";
}

function ustawTlo(kod, dzien) {
    document.body.dataset.pogoda = rodzajPogody(kod);
    document.body.dataset.pora = dzien ? "dzien" : "noc";
}

// --- ZEGAR, IMIENINY, ŚWIĘTA, KSIĘŻYC ---
let imieniny = null, swieta = null, pokazanyDzien = "";

function zegar() {
    const teraz = Date.now();
    ustaw("clock", format(teraz, { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    if (dataISO(teraz) !== pokazanyDzien) kalendarz();
}

function kalendarz() {
    const teraz = Date.now();
    const dzis = pokazanyDzien = dataISO(teraz);
    ustaw("day-of-week", format(teraz, { weekday: "long", day: "numeric", month: "long" }));
    ustaw("moon-info", fazaKsiezyca(teraz));
    if (imieniny && imieniny[dzis.slice(5)]) ustaw("imieniny", "Imieniny: " + imieniny[dzis.slice(5)]);
    if (swieta) {
        const data = Object.keys(swieta).sort().find(d => d >= dzis);
        if (!data) return ustaw("swieto", "");
        const ile = Math.round((Date.parse(data) - Date.parse(dzis)) / 86400000);
        ustaw("swieto", ile === 0 ? `🎉 Dziś: ${swieta[data]}`
            : `Najbliższe święto: ${swieta[data]} (${ile === 1 ? "jutro" : `za ${ile} dni`})`);
    }
}

function fazaKsiezyca(ms) {
    const MIESIAC = 29.530588853;
    const wiek = ((ms - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 % MIESIAC) / MIESIAC;
    const FAZY = ["🌑 Nów", "🌒 Przybywający sierp", "🌓 Pierwsza kwadra", "🌔 Przybywający garbaty",
        "🌕 Pełnia", "🌖 Ubywający garbaty", "🌗 Ostatnia kwadra", "🌘 Ubywający sierp"];
    // Główne fazy trwają ok. doby w każdą stronę, resztę cyklu zajmują fazy pośrednie.
    const cwiartka = Math.round(wiek * 4);
    if (Math.abs(wiek * 4 - cwiartka) * MIESIAC / 4 < 1) return FAZY[cwiartka % 4 * 2];
    return FAZY[Math.floor(wiek * 4) * 2 + 1];
}

// --- ALERTY ---
// Proste reguły liczone z prognozy. To nie są oficjalne ostrzeżenia IMGW.
function policzAlerty(d) {
    const h = d.hourly, teraz = Date.now() / 1000;
    const okno = (od, doo) => h.time.map((t, i) => i).filter(i => h.time[i] > teraz + od * 3600 && h.time[i] <= teraz + doo * 3600);
    const przed = okno(-6, 0), za6 = okno(-1, 6), za12 = okno(-1, 12);
    const kod = i => h.weather_code[i];
    const alerty = [];

    const marznace = za12.find(i => [56, 57, 66, 67].includes(kod(i)));
    const mokro = [...przed, ...za6].some(i => h.rain[i] >= 0.1);
    if (marznace !== undefined) {
        alerty.push(`🧊 Gołoledź: marznące opady ok. ${godzina(h.time[marznace])}`);
    } else if (mokro && za6.some(i => jest(h.temperature_2m[i]) && h.temperature_2m[i] <= 0)) {
        alerty.push("⚠️ Możliwe oblodzenie: deszcz i temperatura do 0°C lub niżej");
    }
    const burza = za12.find(i => kod(i) >= 95);
    if (burza !== undefined) alerty.push(`⛈️ Możliwa burza ok. ${godzina(h.time[burza])}`);
    const poryw = Math.max(...za12.map(i => h.wind_gusts_10m[i] || 0));
    if (poryw >= 17) alerty.push(`💨 Silny wiatr: porywy do ${calk(poryw)} m/s`);
    const min = Math.min(...za12.map(i => jest(h.temperature_2m[i]) ? h.temperature_2m[i] : 99));
    if (min <= -15) alerty.push(`🥶 Silny mróz: do ${calk(min)}°C`);
    return alerty;
}

// --- POGODA ---
const KIERUNKI = ["północny", "północno-wschodni", "wschodni", "południowo-wschodni", "południowy", "południowo-zachodni", "zachodni", "północno-zachodni"];
let pogoda = null, zakres = "48h", bladPogody = false;

const indeksDzis = d => Math.max(0, d.time.findIndex(t => dataISO(poludnie(t)) === dataISO(Date.now())));

// Wiersze tabeli z prognozą na 7 dni, wspólne dla Widełki i wyszukanej miejscowości.
function wierszeDni(d) {
    const dzis = indeksDzis(d);
    return d.time.slice(dzis, dzis + 7).map((t, n) => {
        const i = dzis + n, w = nowy("tr");
        const ikona = nowy("td", "ikona", ikonaKodu(d.weather_code[i], true));
        ikona.title = opisKodu(d.weather_code[i]);
        ikona.setAttribute("aria-label", ikona.title);
        const dzien = dataISO(poludnie(t)) === dataISO(Date.now()) ? "Dziś"
            : format(poludnie(t), { weekday: "short", day: "numeric", month: "numeric" });
        w.append(nowy("td", "", dzien), ikona, nowy("td", "przyg", dzies(d.precipitation_sum[i]) + " mm"),
            nowy("td", "przyg", calk(d.temperature_2m_min[i]) + "°"), nowy("td", "mocne", calk(d.temperature_2m_max[i]) + "°"));
        return w;
    });
}

function rysujPogode() {
    const { current: c, hourly: h, daily: d } = pogoda;
    const dzis = indeksDzis(d);

    ustaw("temp-akt", calk(c.temperature_2m));
    ustaw("pogoda-opis", opisKodu(c.weather_code));
    ustaw("weather-icon", ikonaKodu(c.weather_code, c.is_day));
    ustawTlo(c.weather_code, c.is_day);
    ustaw("odczuwalna", `Odczuwalna ${calk(c.apparent_temperature)}°C`);
    ustaw("sun-info", `🌅 ${godzina(d.sunrise[dzis])} | 🌇 ${godzina(d.sunset[dzis])}`);
    ustaw("wind-info", `💨 Wiatr: ${dzies(c.wind_speed_10m)} m/s, ${KIERUNKI[Math.round(c.wind_direction_10m / 45) % 8]}, porywy ${dzies(c.wind_gusts_10m)} m/s`);
    ustaw("hum-info", `💧 Wilgotność: ${calk(c.relative_humidity_2m)}%`);
    ustaw("press-info", `🧭 Ciśnienie: ${calk(c.pressure_msl)} hPa`);

    el("alerty").replaceChildren(...policzAlerty(pogoda).map(a => nowy("div", "alert-box", a)));

    const start = h.time.findIndex(t => t > Date.now() / 1000 - 3600);
    el("godziny").replaceChildren(...(start < 0 ? [] : h.time.slice(start, start + 24)).map((t, n) => {
        const i = start + n, k = nowy("div", "godz");
        k.append(nowy("div", "przyg", n === 0 ? "teraz" : godzina(t)),
            nowy("div", "ikona", ikonaKodu(h.weather_code[i], h.is_day[i])),
            nowy("div", "mocne", calk(h.temperature_2m[i]) + "°"),
            nowy("div", "przyg", `💧${calk(h.precipitation_probability[i])}%`));
        k.title = opisKodu(h.weather_code[i]);
        return k;
    }));

    el("dni").replaceChildren(...wierszeDni(d));
    rysujWykres();
    wiekDanych();
}

function wiekDanych() {
    const e = el("aktualizacja");
    if (!pogoda) {
        if (bladPogody) { e.textContent = "⚠️ Nie udało się pobrać danych. Kolejna próba za kilka minut."; ustaw("pogoda-opis", "Brak danych"); }
        return;
    }
    const min = (Date.now() / 1000 - pogoda.current.time) / 60;
    const stare = min > STARE_PO_MIN;
    e.classList.toggle("stare", stare);
    e.textContent = (stare ? "⚠️ Dane mogą być nieaktualne. Stan na " : "Stan na ") +
        format(pogoda.current.time * 1000, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function pobierzPogode() {
    try {
        pogoda = await pobierz(URL_POGODA);
        bladPogody = false;
        zapisz("pogoda", pogoda);
        rysujPogode();
    } catch (e) {
        console.error("Pogoda:", e);
        bladPogody = true;
        wiekDanych();
    }
}

// --- POWIETRZE ---
const PROGI = [[20, "Dobra", "#4ade80"], [40, "Zadowalająca", "#a3e635"], [60, "Umiarkowana", "#facc15"],
    [80, "Zła", "#fb923c"], [100, "Bardzo zła", "#f87171"], [Infinity, "Ekstremalnie zła", "#c084fc"]];

function rysujPowietrze({ current: c }) {
    const prog = jest(c.european_aqi) && PROGI.find(p => c.european_aqi <= p[0]);
    ustaw("air-status", prog ? `${prog[1]} (indeks ${calk(c.european_aqi)})` : "Brak danych");
    el("air-card").style.borderLeftColor = prog ? prog[2] : "";
    ustaw("pm25-val", calk(c.pm2_5));
    ustaw("pm10-val", calk(c.pm10));
}

// --- MIASTA ---
function rysujMiasta(lista) {
    el("miasta").replaceChildren(...MIASTA.map((m, i) => {
        const c = lista[i].current, w = nowy("div", "miasto");
        w.append(nowy("span", "", m[0]), nowy("span", "mocne", `${ikonaKodu(c.weather_code, c.is_day)} ${calk(c.temperature_2m)}°`));
        w.title = opisKodu(c.weather_code);
        return w;
    }));
}

async function pobierzDodatek(klucz, url, rysuj) {
    try {
        const dane = await pobierz(url);
        rysuj(dane);
        zapisz(klucz, dane);
    } catch (e) { console.error(klucz + ":", e); }
}

// --- WYSZUKIWARKA MIEJSCOWOŚCI ---
// Open-Meteo podpowiada po początku nazwy i bez polskich znaków, ale nie zna wszystkich wsi.
// Rejestr GUGiK zna też najmniejsze, ale wymaga pełnej nazwy. Dlatego pytamy oba źródła.
const uprosc = s => (s || "").toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s-]+/g, " ").trim();

function odlegloscKm(a, b) {
    const dy = (a.lat - b.lat) * 111.2;
    const dx = (a.lon - b.lon) * 111.2 * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180);
    return Math.hypot(dx, dy);
}

function noweMiejsce(nazwa, gmina, powiat, woj, lat, lon) {
    powiat = (powiat || "").replace(/^powiat (miasto )?/i, "");
    woj = (woj || "").replace(/^województwo /i, "").toLowerCase();
    // Miasto na prawach powiatu nie potrzebuje powtarzania własnej nazwy.
    const opis = [gmina && gmina !== nazwa && "gmina " + gmina, powiat && powiat !== nazwa && "powiat " + powiat, woj && "woj. " + woj];
    return { nazwa, opis: opis.filter(Boolean).join(", "), lat: Number(lat), lon: Number(lon) };
}

async function szukajOpenMeteo(nazwa, signal) {
    const d = await pobierz("https://geocoding-api.open-meteo.com/v1/search?count=100&language=pl&countryCode=PL&name=" + encodeURIComponent(nazwa), signal);
    // Kody PPL* to miejscowości. Pomijamy lotniska, rzeki, góry itp.
    return (d.results || []).filter(m => /^PPL/.test(m.feature_code))
        .map(m => noweMiejsce(m.name, m.admin3, m.admin2, m.admin1, m.latitude, m.longitude));
}

async function szukajGugik(nazwa, signal) {
    const d = await pobierz("https://services.gugik.gov.pl/uug/?request=GetAddress&srid=4326&address=" + encodeURIComponent(nazwa), signal);
    if (d.type !== "city") return [];
    return Object.values(d.results || {}).map(m => noweMiejsce(m.city, m.commune, m.county, m.voivodeship, m.y, m.x));
}

function polaczWyniki(listy, nazwa, region) {
    const wynik = [], szukana = uprosc(nazwa), widelka = { lat: LAT, lon: LON };
    for (const m of listy.flat()) {
        if (!Number.isFinite(m.lat) || !Number.isFinite(m.lon)) continue;
        if (region && !uprosc(m.opis).includes(uprosc(region))) continue;
        // Źródła podają nieco inne współrzędne tej samej miejscowości.
        if (!wynik.some(w => uprosc(w.nazwa) === uprosc(m.nazwa) && odlegloscKm(w, m) < 4)) wynik.push(m);
    }
    // Najpierw pełna zgodność nazwy, od najbliższej Widełki. Reszta w kolejności ze źródła.
    const pelne = wynik.filter(m => uprosc(m.nazwa) === szukana).sort((a, b) => odlegloscKm(a, widelka) - odlegloscKm(b, widelka));
    return [...pelne, ...wynik.filter(m => uprosc(m.nazwa) !== szukana)];
}

let szukanie = null, opoznienie = 0;

function przerwijSzukanie() {
    clearTimeout(opoznienie);
    if (szukanie) szukanie.abort();
    szukanie = null;
}

async function szukaj() {
    przerwijSzukanie();
    const [nazwa, region] = el("szukaj").value.split(",").map(s => s.trim());
    if (nazwa.length < 2) {
        el("szukaj-wyniki").replaceChildren();
        ustaw("szukaj-info", "Wpisz co najmniej 2 litery nazwy.");
        return;
    }
    const to = szukanie = new AbortController();
    const limit = setTimeout(() => to.abort(), 10000);
    ustaw("szukaj-info", "Szukam...");
    const odp = await Promise.allSettled([szukajOpenMeteo(nazwa, to.signal), szukajGugik(nazwa, to.signal)]);
    clearTimeout(limit);
    if (szukanie !== to) return; // w międzyczasie zaczęto nowe wyszukiwanie
    szukanie = null;

    odp.filter(o => o.status === "rejected").forEach(o => console.error("Wyszukiwarka:", o.reason));
    const lista = polaczWyniki(odp.filter(o => o.status === "fulfilled").map(o => o.value), nazwa, region);
    el("szukaj-wyniki").replaceChildren(...lista.map(m => {
        const b = nowy("button");
        b.type = "button";
        b.append(nowy("div", "mocne", m.nazwa), nowy("div", "przyg", m.opis));
        b.addEventListener("click", () => wybierzMiejsce(m));
        return b;
    }));
    if (lista.length) ustaw("szukaj-info", `Znaleziono: ${lista.length}.` + (lista.length > 5 ? " Listę zawęzisz po przecinku, np. „Wola, dębicki”." : ""));
    else if (odp.some(o => o.status === "rejected")) ustaw("szukaj-info", "⚠️ Wyszukiwanie nie powiodło się. Spróbuj ponownie za chwilę.");
    else ustaw("szukaj-info", "Nic nie znaleziono. Wpisz pełną nazwę z polskimi znakami.");
}

// --- POGODA W WYBRANEJ MIEJSCOWOŚCI ---
let miejsce = null; // { nazwa, opis, lat, lon, dane }

function wybierzMiejsce(m) {
    przerwijSzukanie();
    miejsce = { ...m, dane: null };
    zapisz("miejsce", miejsce);
    el("szukaj").value = "";
    el("szukaj-wyniki").replaceChildren();
    ustaw("szukaj-info", "");
    rysujMiejsce();
    pobierzMiejsce();
}

function rysujMiejsce(blad) {
    el("miejsce").hidden = !miejsce;
    if (!miejsce) return;
    ustaw("miejsce-nazwa", miejsce.nazwa);
    ustaw("miejsce-opis", miejsce.opis);
    const dane = miejsce.dane;
    if (!dane) {
        el("miejsce-dane").replaceChildren();
        ustaw("miejsce-stan", blad ? "⚠️ Nie udało się pobrać pogody. Kolejna próba za kilka minut." : "Ładowanie...");
        return;
    }
    const c = dane.current, teraz = nowy("div", "miejsce-teraz"), opis = nowy("div"), tabela = nowy("table", "tabela");
    const ikona = nowy("span", "duza", ikonaKodu(c.weather_code, c.is_day));
    ikona.setAttribute("aria-hidden", "true");
    opis.append(nowy("div", "desc", opisKodu(c.weather_code)), nowy("div", "przyg", `Odczuwalna ${calk(c.apparent_temperature)}°C`));
    teraz.append(ikona, nowy("span", "duza", calk(c.temperature_2m) + "°C"), opis);
    const glowa = nowy("tr");
    glowa.append(...["Dzień", "Pogoda", "Opady", "Min", "Maks"].map(t => nowy("th", "", t)));
    tabela.append(glowa, ...wierszeDni(dane.daily));
    el("miejsce-dane").replaceChildren(teraz,
        nowy("div", "przyg", `💨 ${dzies(c.wind_speed_10m)} m/s, porywy ${dzies(c.wind_gusts_10m)} m/s · 💧 ${calk(c.relative_humidity_2m)}% · 🧭 ${calk(c.pressure_msl)} hPa`),
        tabela);
    const stare = blad || Date.now() / 1000 - c.time > STARE_PO_MIN * 60;
    ustaw("miejsce-stan", (stare ? "⚠️ Dane mogą być nieaktualne. Stan na " : "Stan na ") +
        format(c.time * 1000, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }));
}

async function pobierzMiejsce() {
    const m = miejsce;
    if (!m) return;
    try {
        const dane = await pobierz(`https://api.open-meteo.com/v1/forecast?latitude=${m.lat}&longitude=${m.lon}` +
            "&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,pressure_msl,wind_speed_10m,wind_gusts_10m" +
            "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&wind_speed_unit=ms&forecast_days=7" + WSPOLNE);
        if (miejsce !== m) return; // wybrano już inną miejscowość
        m.dane = dane;
        zapisz("miejsce", m);
        rysujMiejsce();
    } catch (e) {
        console.error("Miejscowość:", e);
        if (miejsce === m) rysujMiejsce(true);
    }
}

el("szukaj").addEventListener("input", () => {
    przerwijSzukanie();
    if (el("szukaj").value.trim().length >= 2) opoznienie = setTimeout(szukaj, 400);
    else { el("szukaj-wyniki").replaceChildren(); ustaw("szukaj-info", ""); }
});
el("szukaj-form").addEventListener("submit", e => { e.preventDefault(); szukaj(); });
el("miejsce-zamknij").addEventListener("click", () => {
    miejsce = null;
    zapisz("miejsce", null);
    rysujMiejsce();
    el("szukaj").focus();
});

// --- REKORDY (historia.json uzupełniana raz dziennie przez GitHub Actions) ---
function rysujRekordy(historia) {
    const dni = Object.entries(historia).sort();
    if (dni.length < 7) return;
    const data = d => format(Date.parse(d + "T12:00:00Z"), { day: "numeric", month: "long", year: "numeric" });
    const naj = (pole, lepszy) => dni.filter(d => jest(d[1][pole])).reduce((a, b) => lepszy(b[1][pole], a[1][pole]) ? b : a);
    const wiecej = (a, b) => a > b, mniej = (a, b) => a < b;
    const wiersz = (nazwa, pole, jedn, por) => {
        const r = naj(pole, por);
        return nowy("div", "", `${nazwa}: ${dzies(r[1][pole])}${jedn} (${data(r[0])})`);
    };
    el("rekordy").replaceChildren(wiersz("🔥 Najcieplej", "max", "°C", wiecej), wiersz("🥶 Najzimniej", "min", "°C", mniej),
        wiersz("🌧️ Największy opad", "opady", " mm", wiecej), wiersz("💨 Najsilniejszy poryw", "porywy", " m/s", wiecej));
    ustaw("rekordy-od", `Archiwum od ${data(dni[0][0])}, liczba dni: ${dni.length}`);
    el("rekordy-karta").hidden = false;
}

// --- WYKRES ---
function daneWykresu() {
    const { hourly: h, daily: d } = pogoda, teraz = Date.now() / 1000;
    if (zakres === "48h") {
        const idx = h.time.map((t, i) => i).filter(i => Math.abs(h.time[i] - teraz) <= 24 * 3600);
        return {
            czas: idx.map(i => h.time[i]), teraz,
            serie: [{ nazwa: "Temperatura", kolor: "#d95926", w: idx.map(i => h.temperature_2m[i]) }],
            os: t => format(t * 1000, { hour: "2-digit" }) + ":00",
            pelna: t => format(t * 1000, { weekday: "short", hour: "2-digit", minute: "2-digit" })
        };
    }
    const dzis = dataISO(Date.now());
    const idx = d.time.map((t, i) => i).filter(i => dataISO(poludnie(d.time[i])) < dzis);
    const dzien = t => format(poludnie(t), { day: "numeric", month: "numeric" });
    return {
        czas: idx.map(i => d.time[i]),
        serie: [{ nazwa: "Maksimum", kolor: "#d95926", w: idx.map(i => d.temperature_2m_max[i]) },
            { nazwa: "Minimum", kolor: "#3987e5", w: idx.map(i => d.temperature_2m_min[i]) }],
        os: dzien, pelna: dzien
    };
}

function rysujWykres() {
    if (!pogoda) return;
    const { czas, serie, os, pelna, teraz } = daneWykresu();
    const pudlo = el("wykres"), W = Math.max(240, pudlo.clientWidth), H = 200;
    const L = 34, P = 12, G = 12, D = 24;
    const wszystkie = serie.flatMap(s => s.w).filter(jest);
    if (czas.length < 2 || !wszystkie.length) {
        pudlo.replaceChildren(nowy("p", "przyg", "Brak danych do wykresu"));
        el("legenda").replaceChildren();
        el("wykres-tabela").replaceChildren();
        return;
    }

    const rozpietosc = Math.max(...wszystkie) - Math.min(...wszystkie);
    const krok = [1, 2, 5, 10, 20].find(k => rozpietosc / k <= 5) || 20;
    const dol = Math.floor(Math.min(...wszystkie) / krok) * krok;
    const gora = Math.max(dol + krok, Math.ceil(Math.max(...wszystkie) / krok) * krok);
    const x = t => L + (t - czas[0]) / (czas[czas.length - 1] - czas[0]) * (W - L - P);
    const y = v => G + (gora - v) / (gora - dol) * (H - G - D);

    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    const dodaj = (tag, atr, tekst) => {
        const e = document.createElementNS(NS, tag);
        for (const k in atr) e.setAttribute(k, atr[k]);
        if (tekst !== undefined) e.textContent = tekst;
        svg.append(e);
        return e;
    };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Wykres temperatury, od ${dzies(Math.min(...wszystkie))} do ${dzies(Math.max(...wszystkie))}°C. Wartości są w tabeli poniżej.`);

    for (let v = dol; v <= gora; v += krok) {
        dodaj("line", { x1: L, x2: W - P, y1: y(v), y2: y(v), class: v === 0 ? "siatka zero" : "siatka" });
        dodaj("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end" }, calk(v) + "°");
    }
    const ile = Math.min(5, Math.floor(W / 65));
    for (let n = 0; n < ile; n++) {
        const t = czas[Math.round(n * (czas.length - 1) / (ile - 1))];
        dodaj("text", { x: x(t), y: H - 6, "text-anchor": n === 0 ? "start" : n === ile - 1 ? "end" : "middle" }, os(t));
    }
    if (teraz) {
        dodaj("line", { x1: x(teraz), x2: x(teraz), y1: G, y2: H - D, class: "teraz" });
        dodaj("text", { x: x(teraz) + 4, y: G + 8 }, "teraz");
    }
    for (const s of serie) {
        let przerwa = true, sciezka = "";
        s.w.forEach((v, i) => {
            if (!jest(v)) { przerwa = true; return; }
            sciezka += `${przerwa ? "M" : "L"}${x(czas[i]).toFixed(1)} ${y(v).toFixed(1)}`;
            przerwa = false;
        });
        dodaj("path", { d: sciezka, stroke: s.kolor, class: "linia" });
    }

    const pion = dodaj("line", { y1: G, y2: H - D, class: "kursor", visibility: "hidden" });
    const punkty = serie.map(s => dodaj("circle", { r: 4.5, fill: s.kolor, class: "punkt", visibility: "hidden" }));
    const dymek = nowy("div", "dymek");
    dymek.hidden = true;
    const pokaz = ev => {
        const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width;
        let i = 0;
        czas.forEach((t, n) => { if (Math.abs(x(t) - px) < Math.abs(x(czas[i]) - px)) i = n; });
        const cx = x(czas[i]);
        pion.setAttribute("x1", cx); pion.setAttribute("x2", cx); pion.setAttribute("visibility", "visible");
        punkty.forEach((p, n) => {
            const v = serie[n].w[i];
            p.setAttribute("visibility", jest(v) ? "visible" : "hidden");
            if (jest(v)) { p.setAttribute("cx", cx); p.setAttribute("cy", y(v)); }
        });
        dymek.replaceChildren(nowy("div", "przyg", pelna(czas[i])), ...serie.map(s => {
            const w = nowy("div"), kreska = nowy("i", "kreska");
            kreska.style.background = s.kolor;
            w.append(kreska, nowy("b", "", dzies(s.w[i]) + "°C "), nowy("span", "przyg", s.nazwa));
            return w;
        }));
        dymek.hidden = false;
        const obok = cx + 12 + dymek.offsetWidth <= W ? cx + 12 : cx - 12 - dymek.offsetWidth;
        dymek.style.left = Math.max(0, obok) + "px";
    };
    svg.addEventListener("pointermove", pokaz);
    svg.addEventListener("pointerdown", pokaz);
    svg.addEventListener("pointerleave", () => {
        dymek.hidden = true;
        [pion, ...punkty].forEach(e => e.setAttribute("visibility", "hidden"));
    });
    pudlo.replaceChildren(svg, dymek);

    el("legenda").replaceChildren(...(serie.length < 2 ? [] : serie.map(s => {
        const w = nowy("span"), kreska = nowy("i", "kreska");
        kreska.style.background = s.kolor;
        w.append(kreska, s.nazwa);
        return w;
    })));

    const glowa = nowy("tr");
    glowa.append(nowy("th", "", "Czas"), ...serie.map(s => nowy("th", "", s.nazwa)));
    el("wykres-tabela").replaceChildren(glowa, ...czas.map((t, i) => {
        const w = nowy("tr");
        w.append(nowy("td", "", pelna(t)), ...serie.map(s => nowy("td", "", dzies(s.w[i]) + "°")));
        return w;
    }));
}

document.querySelectorAll("[data-zakres]").forEach(b => b.addEventListener("click", () => {
    zakres = b.dataset.zakres;
    document.querySelectorAll("[data-zakres]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    rysujWykres();
}));
let szerokosc = window.innerWidth;
window.addEventListener("resize", () => {
    if (window.innerWidth !== szerokosc) { szerokosc = window.innerWidth; rysujWykres(); }
});

// --- START ---
let ostatnie = 0;
function odswiez() {
    ostatnie = Date.now();
    pobierzPogode();
    pobierzDodatek("powietrze", URL_POWIETRZE, rysujPowietrze);
    pobierzDodatek("miasta", URL_MIASTA, rysujMiasta);
    pobierzMiejsce();
}

function zPamieci(klucz, rysuj) {
    const dane = odczytaj(klucz);
    if (dane) try { rysuj(dane); } catch (e) { console.error("Pamięć podręczna:", e); }
}

zegar();
setInterval(zegar, 1000);
zPamieci("pogoda", d => { pogoda = d; rysujPogode(); });
zPamieci("powietrze", rysujPowietrze);
zPamieci("miasta", rysujMiasta);
zPamieci("miejsce", m => { miejsce = m; rysujMiejsce(); });
odswiez();
setInterval(odswiez, ODSWIEZANIE_MS);
setInterval(wiekDanych, 60000);
// Telefon usypia karty w tle, więc po powrocie do strony odświeżamy od razu.
document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - ostatnie > 5 * 60000) odswiez();
});
pobierz("dane.json").then(d => { imieniny = d; kalendarz(); }).catch(e => console.error("Imieniny:", e));
pobierz("holidays.json").then(d => { swieta = d; kalendarz(); }).catch(e => console.error("Święta:", e));
pobierz("historia.json").then(rysujRekordy).catch(e => console.error("Rekordy:", e));
