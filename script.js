// =====================================================================
//  Strassenlage: Scrollytelling über Unfälle nach Strassenart (von der Nebenstrasse bis zur Autobahn)
//
//  Aufbau dieser Datei:
//    1. Einstellungen und Codetabellen
//    2. Hilfsfunktionen
//    3. Daten laden und zusammenfassen
//    4. Texte für Beschriftung und Textfeld rechts
//    5. Diagramm links (Chart.js)
//    6. DOM-Elemente
//    7. Grafiken (Auto, Lastwagen, Aufprall)
//    8. Welt aufbauen (Strassen, Parkplatz, Haus, Bäume, Fahrzeuge)
//    9. Kamera und Rendern beim Scrollen
//   10. Filter unter der Geschichte
//
//  Das ganze Aussehen steht in styles.css.
//  Dieses Script setzt nur Klassen und Zahlen als CSS-Variablen (zum Beispiel --x oder --sichtbar).
//  Was mit diesen Zahlen passiert, entscheidet das CSS.
// =====================================================================


// =====================================================================
// 1. Einstellungen und Codetabellen
// =====================================================================
const URL_DATEN = "etl/unload.php?crashes=true";
const JAHR_MIN = 1992;
const JAHR_MAX = 2025;
const SPLIT = 2008;      // für «früher / heute» in der Beschriftung (JAHR_MIN bis SPLIT gegen SPLIT + 1 bis JAHR_MAX)

// Codes des BFS-Datensatzes und ihre Namen. Die Daten dürfen Nummern oder schon Texte liefern.
const STRASSEN_NAMEN = {
    430: "Autobahn",
    431: "Autostrasse",
    432: "Hauptstrasse",
    433: "Nebenstrasse",
    434: "Autobahnnebenanlage",
};

// Offizielle BFS-Bezeichnungen, darum hier keine Rechtschreibprüfung
// noinspection SpellCheckingInspection
const UNFALLTYP_NAMEN = {
    0: "Schleuder-, Selbstunfall",
    1: "Unfall beim Überholen, Fahrstreifenwechsel",
    2: "Auffahrunfall",
    3: "Abbiegeunfall",
    4: "Einbiegeunfall",
    5: "Unfall beim Überqueren der Fahrbahn",
    6: "Frontalkollision",
    8: "Fussgängerunfall",        // einen Code 7 gibt es nicht
};

// kurz = Beschriftung in der Legende, farbe = Endung der CSS-Klasse für Balken und Punkt (zum Beispiel farbe-leicht)
const SCHWERE_NAMEN = {
    31500: { name: "Unfall mit Leichtverletzten", kurz: "Leichtverletzte", farbe: "leicht" },
    3160:  { name: "Unfall mit Schwerverletzten", kurz: "Schwerverletzte", farbe: "schwer" },
    317:   { name: "Unfall mit Getöteten",        kurz: "Getötete",        farbe: "tot" },
};
const SCHWERE_REIHE = ["31500", "3160", "317"];

// Saison: kommt aus der Spalte "season" der Datenbank (April–September = Sommer, Oktober–März = Winter)
const SAISON_REIHE = ["Sommer", "Winter"];
const SAISON_NAMEN = {
    Sommer: { kurz: "Apr–Sep", farbe: "sommer" },
    Winter: { kurz: "Okt–Mär", farbe: "winter" },
};

// Reihenfolge der Geschichte. "code" = Strassenart (siehe STRASSEN_NAMEN), "titel" = Anzeige.
const PHASEN = [
    { code: "433", titel: "Nebenstrassen" },
    { code: "432", titel: "Hauptstrassen" },
    { code: "431", titel: "Autostrassen" },
    { code: "430", titel: "Autobahnen" },
];

// Zeitplan als Scrollfortschritt von 0 bis 1
const ZEIT = {
    heroFade:   [0.015, 0.065],                              // Titel blendet aus, die Welt rutscht an ihren Platz
    phaseStart: [0, 0.31, 0.55, 0.78],                       // ab hier gehören Diagramme/Text zur Phase (Mitte der Wolken)
    reveal:     [0.17, 0.35, 0.59, 0.82],                    // Beschriftung blendet ein (nach den Wolken)
    hide:       [0.27, 0.51, 0.74, 1.10],                    // Beschriftung blendet aus (Wolken kommen)
    pans:       [[0.27, 0.35], [0.51, 0.59], [0.74, 0.82]],  // Übergang zur nächsten Strasse: Wolken decken alles zu, Kamera fliegt weiter
    crash:      [0.23, 0.46, 0.69, 0.925],                   // Aufprall je Phase
    crash4b:    0.96,                                        // zweiter Aufprall auf der Autobahn
};
const [P2, P3, P4] = ZEIT.pans.map(p => p[1]);               // Scrollpunkte, ab denen das nächste Auto losfährt


// =====================================================================
// 2. Hilfsfunktionen
// =====================================================================
const $ = s => document.querySelector(s);
const clamp01 = x => Math.max(0, Math.min(1, x));
const begrenzen = (min, x, max) => Math.max(min, Math.min(max, x));
const smoothStep = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fmt = n => Math.round(n).toLocaleString("de-CH");
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const summe = a => a.reduce((s, v) => s + v, 0);
const rangliste = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]);
const prozent = anteil => (anteil * 100).toLocaleString("de-CH", { maximumFractionDigits: anteil < 0.1 ? 1 : 0 }) + " %";
const veraenderung = (alt, neu) => alt > 0 ? Math.round((neu - alt) / alt * 100) : null;
const veraenderungText = d => d === null ? "" : ` (${d > 0 ? "+" : ""}${d} %)`;

// CSS-Variablen setzen und lesen
const setzeVars = (el, werte) => { for (const [k, v] of Object.entries(werte)) el.style.setProperty(`--${k}`, v); };
const cssWert = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// CSS-Variablen als Text für ein style-Attribut, zum Beispiel cssVars({ anteil: "40%" })
const cssVars = werte => Object.entries(werte).map(([k, v]) => `--${k}:${v}`).join(";");
// Position und Grösse in Pixeln, zum Beispiel pos({x: 10, y: 20})
const pos = werte => cssVars(Object.fromEntries(Object.entries(werte).map(([k, v]) => [k, v + "px"])));


// =====================================================================
// 3. Daten laden und zusammenfassen
// =====================================================================
/**
 * Ein Datensatz, so wie ihn unload.php aus der Datenbank (Tabelle crashes) liefert
 * @typedef {Object} DbZeile
 * @property {string|number} year           Jahr
 * @property {string} season                "Sommer" oder "Winter"
 * @property {string|number} road_type      Strassenart (Name oder Code)
 * @property {string|number} accident_type  Unfalltyp (Name oder Code)
 * @property {string|number} severity       Unfallschwere (Name oder Code)
 * @property {string|number} accidents      Anzahl Unfälle
 */

/**
 * Der Rest dieser Datei arbeitet mit diesen Feldnamen (camelCase).
 * @typedef {Object} Unfall
 * @property {string|number} year
 * @property {string} season
 * @property {string|number} roadType
 * @property {string|number} accidentType
 * @property {string|number} severity
 * @property {number} accidents
 */

// Die Datenbank nennt die Spalten road_type und accident_type, der Rest des Codes sagt roadType und accidentType.
// Hier wird einmal übersetzt. Zeilen im alten Format (camelCase) funktionieren weiterhin.
/** @returns {Unfall} */
function zeileUebersetzen(z) {
    return {
        year:         z.year,
        season:       z.season,
        roadType:     z.road_type ?? z.roadType,
        accidentType: z.accident_type ?? z.accidentType,
        severity:     z.severity,
        accidents:    Number(z.accidents) || 0,      // MySQL liefert Zahlen je nach Einstellung als Text
    };
}

/** @returns {Promise<Unfall[]>} */
async function datenLaden() {
    try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);   // hängt der Server, geht es nach 8 s ohne Daten weiter
        const res = await fetch(URL_DATEN, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (Array.isArray(json) && json.length) return json.map(zeileUebersetzen);
        console.warn("unload.php hat keine Zeilen geliefert. Ist die Tabelle crashes gefüllt (load.php ausgeführt)?", json);
    } catch (err) {
        console.warn("Daten nicht erreichbar:", URL_DATEN, err);
    }
    return [];
}
const data = await datenLaden();

// Liefert den Code als Text, egal ob die Daten die Nummer (433) oder schon den Namen ("Nebenstrasse") enthalten
const unbekannt = { Strassenart: new Set(), Unfalltyp: new Set(), Unfallschwere: new Set() };
function codeVon(tabelle, wert, dimension) {
    const s = String(wert).trim();
    if (s in tabelle) return s;
    const treffer = Object.keys(tabelle).find(k => {
        const name = typeof tabelle[k] === "string" ? tabelle[k] : tabelle[k].name;
        return name.toLowerCase() === s.toLowerCase();
    });
    if (treffer !== undefined) return treffer;
    unbekannt[dimension].add(s);
    return s;
}
const nameVon = (tabelle, code) => {
    const t = tabelle[code];
    return t === undefined ? `Code ${code}` : (typeof t === "string" ? t : t.name);
};

const proStrasse = {};   // {strassenCode: {jahr: anzahl}}
const schwere = {};      // {strassenCode: {schwereCode: anzahl}}
const saisons = {};      // {strassenCode: {Sommer: {n, typen, schwere}, Winter: {n, typen, schwere}}}
for (const e of data) {
    const j = Number(e.year);
    if (j < JAHR_MIN || j > JAHR_MAX) continue;
    const n = Number(e.accidents) || 0;
    const strasse = codeVon(STRASSEN_NAMEN, e.roadType, "Strassenart");
    const typ = codeVon(UNFALLTYP_NAMEN, e.accidentType, "Unfalltyp");
    const sch = codeVon(SCHWERE_NAMEN, e.severity, "Unfallschwere");
    proStrasse[strasse] ??= {};
    proStrasse[strasse][j] = (proStrasse[strasse][j] || 0) + n;
    schwere[strasse] ??= {};
    schwere[strasse][sch] = (schwere[strasse][sch] || 0) + n;

    // Saison (Sommer/Winter), falls die Daten das Feld "season" enthalten
    const saison = SAISON_REIHE.find(s => s.toLowerCase() === String(e.season ?? "").trim().toLowerCase());
    if (saison) {
        const sa = ((saisons[strasse] ??= {})[saison] ??= { n: 0, typen: {}, schwere: {} });
        sa.n += n;
        sa.typen[typ] = (sa.typen[typ] || 0) + n;
        sa.schwere[sch] = (sa.schwere[sch] || 0) + n;
    }
}
console.log("Strassenarten in den Daten:", Object.keys(proStrasse).map(c => `${c} = ${nameVon(STRASSEN_NAMEN, c)}`));
console.log("Saison-Daten:", Object.keys(saisons).length ? "vorhanden" : "fehlen – Spalte «season» in der Tabelle crashes prüfen");
for (const [dim, set] of Object.entries(unbekannt)) {
    if (set.size) console.warn(`Unbekannte ${dim}-Werte: ${[...set].join(", ")} – bitte die Tabelle oben ergänzen. ` +
        `Falls dort kleine Zahlen wie 0, 1 und 2 in anderer Reihenfolge stehen, liefert die PHP-Datei evtl. Positionen statt Codes.`);
}

const jahreAlt = range(JAHR_MIN, SPLIT);
const jahreNeu = range(SPLIT + 1, JAHR_MAX);
const jahreAlle = range(JAHR_MIN, JAHR_MAX);
const werte = (code, jahre) => jahre.map(j => proStrasse[code]?.[j] ?? 0);


// =====================================================================
// 4. Texte für Beschriftung (oben) und Textfeld (rechts)
// =====================================================================
// Gestapelter Balken mit einem Segment pro Teil (Farbe über die Klasse, Breite über --anteil)
const balkenTeile = teile => teile.map(({ anteil, farbe }) =>
    `<span class="farbe-${farbe}" style="${cssVars({ anteil: (anteil * 100).toFixed(2) + "%" })}"></span>`).join("");
const punkt = farbe => `<i class="farbe-${farbe}"></i>`;

// Beschriftung oben: Unfallschwere als Balken + Durchschnitt früher/heute
function faktenText(i) {
    const code = PHASEN[i].code;
    if (!proStrasse[code]) return `Für «${esc(nameVon(STRASSEN_NAMEN, code))}» wurden keine Daten gefunden.`;
    const alt = werte(code, jahreAlt), neu = werte(code, jahreNeu);
    const avgA = summe(alt) / alt.length, avgN = summe(neu) / neu.length;

    const sch = schwere[code];
    const totalSch = summe(Object.values(sch));
    const reihe = SCHWERE_REIHE.map(c => ({ ...SCHWERE_NAMEN[c], anteil: (sch[c] || 0) / totalSch }));
    const legende = reihe.map(t => `<span>${punkt(t.farbe)}${esc(t.kurz)} ${prozent(t.anteil)}</span>`).join(" &nbsp; ");

    return `<span class="c-bar">${balkenTeile(reihe)}</span>` +
        `<span class="c-legend">${legende}</span>` +
        `<span class="c-avg">Ø ${fmt(avgA)} Unfälle pro Jahr früher → Ø ${fmt(avgN)} heute${veraenderungText(veraenderung(avgA, avgN))}</span>`;
}

// Textfeld rechts: Sommer und Winter plus weitere Details
function saisonText(i) {
    const { code, titel } = PHASEN[i];
    const kopf = `<p class="s-head">${esc(titel)} · ${JAHR_MIN}–${JAHR_MAX}</p>`;
    if (!proStrasse[code]) return kopf + `<p class="s-note">Keine Daten gefunden.</p>`;
    const s = saisons[code];
    if (!s) return kopf + `<p class="s-note">Für die Aufteilung in Sommer und Winter braucht die Seite die Spalte <code>season</code> in der Tabelle <code>crashes</code>.</p>`;

    const jahre = JAHR_MAX - JAHR_MIN + 1;
    const total = summe(SAISON_REIHE.map(n => s[n]?.n || 0));

    // Kennzahlen pro Saison
    const sp = {};
    for (const n of SAISON_REIHE) {
        const a = s[n] ?? { n: 0, typen: {}, schwere: {} };
        const typ = rangliste(a.typen)[0];
        const schwer = (a.schwere["3160"] || 0) + (a.schwere["317"] || 0);
        sp[n] = {
            anteil: a.n / total,
            anzahl: fmt(a.n),
            proJahr: fmt(a.n / jahre),
            typ: typ ? `${esc(nameVon(UNFALLTYP_NAMEN, typ[0]))} (${prozent(typ[1] / a.n)})` : "–",
            folgen: a.n ? prozent(schwer / a.n) : "–",
        };
    }
    const balken = balkenTeile(SAISON_REIHE.map(n => ({ anteil: sp[n].anteil, farbe: SAISON_NAMEN[n].farbe })));
    const legende = SAISON_REIHE.map(n => `<span>${punkt(SAISON_NAMEN[n].farbe)}${n} ${prozent(sp[n].anteil)}</span>`).join("");
    const zeile = (label, feld) => `<tr><th>${label}</th>${SAISON_REIHE.map(n => `<td>${sp[n][feld]}</td>`).join("")}</tr>`;
    const kopfzeile = `<tr><th></th>${SAISON_REIHE.map(n => `<td><b>${n}</b><br>${SAISON_NAMEN[n].kurz}</td>`).join("")}</tr>`;

    // Verlauf über alle Jahre
    const reihe = jahreAlle.map(j => [j, proStrasse[code]?.[j] ?? 0]);
    const hoch = reihe.reduce((a, b) => (b[1] > a[1] ? b : a));
    const tief = reihe.reduce((a, b) => (b[1] < a[1] ? b : a));
    const erst = reihe[0], letzt = reihe[reihe.length - 1];

    return kopf +
        `<div class="s-bar">${balken}</div>` +
        `<div class="s-legend">${legende}</div>` +
        `<div class="s-more">` +
        `<table>${kopfzeile}${zeile("Unfälle", "anzahl")}${zeile("Ø pro Jahr", "proJahr")}${zeile("Häufigster Typ", "typ")}${zeile("Schwere Folgen¹", "folgen")}</table>` +
        `<p class="s-line">Höchststand <b>${hoch[0]}</b> (${fmt(hoch[1])} Unfälle), Tiefststand <b>${tief[0]}</b> (${fmt(tief[1])})</p>` +
        `<p class="s-line">${erst[0]} → ${letzt[0]}: ${fmt(erst[1])} → ${fmt(letzt[1])} Unfälle${veraenderungText(veraenderung(erst[1], letzt[1]))}</p>` +
        `<p class="s-note">¹ Unfälle mit Schwerverletzten oder Getöteten</p>` +
        `</div>`;
}


// =====================================================================
// 5. Diagramm links mit allen Jahren in einem Verlauf
// =====================================================================
// Chart.js wird in index.html als eigenes Script geladen und steht danach als window.Chart bereit.
// Es zeichnet auf ein canvas und liest seine Farben deshalb aus den CSS-Variablen --chart-line usw.
const Chart = /** @type {any} */ (window).Chart;

function chartBauen(canvasId, jahre) {
    if (typeof Chart === "undefined") return null;
    Chart.defaults.font.family = cssWert("--sans");
    Chart.defaults.color = cssWert("--chart-text");
    return new Chart(document.getElementById(canvasId), {
        type: "line",
        data: { labels: jahre, datasets: [{
                data: [], borderColor: cssWert("--chart-line"), backgroundColor: cssWert("--chart-fill"), borderWidth: 2.5,
                fill: true, tension: 0.2, pointRadius: 0
            }] },
        options: {
            maintainAspectRatio: false,
            animation: { duration: 500 },
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, grid: { color: cssWert("--chart-grid") } }, x: { grid: { display: false }, ticks: { maxTicksLimit: 6 } } }
        }
    });
}
const chartL = chartBauen("chartLinks", jahreAlle);


// =====================================================================
// 6. DOM-Elemente
// =====================================================================
const story = $("#story"), scene = $("#scene"), world = $("#world");
const hero = $("#hero");
const caption = $("#caption"), capNum = $("#capNum"), capTitle = $("#capTitle"), capFacts = $("#capFacts");
const panelL = $("#panelL"), panelR = $("#panelR");
const sumL = $("#sumL"), seasonBox = $("#seasonText");
$("#titleL").textContent = `Entwicklung · ${JAHR_MIN}–${JAHR_MAX}`;
$("#titleR").textContent = "Sommer und Winter";

const kulissenLayer = document.createElement("div");
const fahrzeugLayer = document.createElement("div");
kulissenLayer.className = "layer";
fahrzeugLayer.className = "layer";
world.append(kulissenLayer, fahrzeugLayer);


// =====================================================================
// 7. Grafiken (Blick von oben, Front zeigt nach oben)
// =====================================================================
// Die SVGs enthalten nur Formen. Farben und Grösse kommen aus dem CSS (Abschnitt 8).
const carSVG = `<svg viewBox="0 0 60 110">
  <rect class="rad" x="2" y="18" width="9" height="22" rx="3"/>
  <rect class="rad" x="49" y="18" width="9" height="22" rx="3"/>
  <rect class="rad" x="2" y="70" width="9" height="22" rx="3"/>
  <rect class="rad" x="49" y="70" width="9" height="22" rx="3"/>
  <rect class="karosserie" x="8" y="4" width="44" height="102" rx="16"/>
  <path class="scheibe" d="M14 32 Q30 26 46 32 L44 48 H16 Z"/>
  <rect class="dach" x="14" y="48" width="32" height="24" rx="4"/>
  <path class="scheibe" d="M16 72 H44 L46 84 Q30 90 14 84 Z"/>
  <rect class="licht-vorne" x="13" y="6" width="9" height="5" rx="2"/>
  <rect class="licht-vorne" x="38" y="6" width="9" height="5" rx="2"/>
  <rect class="licht-hinten" x="13" y="99" width="9" height="4" rx="2"/>
  <rect class="licht-hinten" x="38" y="99" width="9" height="4" rx="2"/>
</svg>`;

const truckSVG = `<svg viewBox="0 0 60 170">
  <rect class="rad" x="1" y="14" width="6" height="20" rx="2"/>
  <rect class="rad" x="53" y="14" width="6" height="20" rx="2"/>
  <rect class="rad" x="1" y="128" width="6" height="30" rx="2"/>
  <rect class="rad" x="53" y="128" width="6" height="30" rx="2"/>
  <rect class="ladung" x="4" y="52" width="52" height="114" rx="4"/>
  <path class="rippen" d="M10 62 H50 M10 82 H50 M10 102 H50 M10 122 H50 M10 142 H50"/>
  <rect class="kabine" x="7" y="4" width="46" height="44" rx="10"/>
  <path class="scheibe" d="M12 12 Q30 7 48 12 L46 24 H14 Z"/>
  <rect class="licht-hinten" x="11" y="162" width="10" height="4" rx="2"/>
  <rect class="licht-hinten" x="39" y="162" width="10" height="4" rx="2"/>
</svg>`;

// Stern mit n Zacken (Aussenradius R, Innenradius r) um den Mittelpunkt 75/75
function starPath(R, r, n) {
    let d = "";
    for (let i = 0; i < n * 2; i++) {
        const a = Math.PI * i / n, rad = i % 2 ? r : R;
        d += (i ? "L" : "M") + (75 + rad * Math.cos(a)).toFixed(1) + " " + (75 + rad * Math.sin(a)).toFixed(1);
    }
    return d + "Z";
}
const boomSVG = `<svg viewBox="0 0 150 150">
  <path class="stern-aussen" d="${starPath(72, 38, 10)}"/>
  <path class="stern-innen" d="${starPath(44, 24, 10)}"/>
</svg>`;


// =====================================================================
// 8. Welt aufbauen (beim Start und bei jeder Grössenänderung)
// =====================================================================
// Keyframe: bei Scrollfortschritt p steht das Fahrzeug bei x/y mit Drehung rot (Grad)
const K = (p, x, y, rot) => ({ p, x, y, rot });

// Position zwischen zwei Keyframes linear berechnen
function pose(keys, p) {
    if (p <= keys[0].p) return keys[0];
    const last = keys[keys.length - 1];
    if (p >= last.p) return last;
    let i = 0;
    while (keys[i + 1].p < p) i++;
    const a = keys[i], b = keys[i + 1];
    const u = (p - a.p) / (b.p - a.p);
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, rot: a.rot + (b.rot - a.rot) * u };
}

// Kreisbogen für Kurven: th in Grad, Position = Mittelpunkt + Radius * (cos, sin), Bildschirm-y zeigt nach unten
function arc(p0, p1, mx, my, rad, th0, th1, rotOffset, n = 5) {
    const out = [];
    for (let i = 0; i < n; i++) {
        const u = i / (n - 1), th = th0 + (th1 - th0) * u, t = th * Math.PI / 180;
        out.push(K(p0 + (p1 - p0) * u, mx + rad * Math.cos(t), my + rad * Math.sin(t), th + rotOffset));
    }
    return out;
}

let startVersatz = 0;      // Welt startet um diese Pixel nach unten verschoben (Platz für den Titel)
let W = 0, H = 0, tl = null, phaseIdx = -1;

function layout() {
    W = scene.clientWidth;
    H = scene.clientHeight;
    const cx = W / 2;

    const road = [
        { cls: "neben", w: begrenzen(150, W * 0.14, 210), top: 0.40 * H, bottom: 2 * H },
        { cls: "haupt", w: begrenzen(190, W * 0.19, 290), top: 2 * H,    bottom: 3 * H },
        { cls: "auto",  w: begrenzen(230, W * 0.24, 350), top: 3 * H,    bottom: 4 * H },
        { cls: "bahn",  w: begrenzen(340, W * 0.36, 520), top: 4 * H,    bottom: 5.9 * H },
    ];
    const [r0, r1, r2, r3] = road;

    // ----- Phase 1: Parkplatz, Haus, Abbiegen -----
    const roadLeft = cx - r0.w / 2, roadRight = cx + r0.w / 2;
    const lane1 = cx - r0.w / 4;                       // Rechtsverkehr, Fahrt nach unten = linke Bildhälfte
    const lotTop = 0.50 * H;
    const lotH = 275;                                  // Höhe des Parkplatzes (gleicher Wert wie .lot im CSS)
    // So weit nach unten schieben, wie der Parkplatz noch komplett im Bild bleibt (schmale Bildschirme: Titel steht oben)
    startVersatz = W >= 900 ? Math.max(0.04 * H, Math.min(0.30 * H, H - lotTop - lotH - 28)) : 0.30 * H;
    const lotRight = roadLeft - 14;
    const lotW = Math.max(70, Math.min(W * 0.34, 420, lotRight - 8));
    const lotLeft = lotRight - lotW;
    const xLot = lotLeft + 35;                         // Mitte der ersten Parkbucht
    const yP = lotTop + 75;
    const rad = begrenzen(30, (lane1 - xLot) / 2, 60);
    const aY0 = lotTop + 150;
    const y1 = aY0 + rad;                              // Mittellinie der Ausfahrt
    const xr = lane1 - rad;
    const yc1 = 1.55 * H;                              // Unfallstelle Nebenstrasse
    const yo = yc1 + 70;                               // Einfahrt des Unfallgegners
    const gap = W < 800 ? 24 : 60;
    const houseLeft = roadRight + gap;
    const houseW = Math.max(70, Math.min(W * 0.26, 360, W - houseLeft - 8));
    const houseTop = 0.44 * H, houseH = 0.30 * H;

    // ----- Statische Elemente: nur Klasse + Position/Grösse als CSS-Variablen -----
    let html = "";
    for (const r of road) {
        html += `<div class="road ${r.cls}" style="${pos({ y: r.top, w: r.w, h: r.bottom - r.top })}"></div>`;
    }
    html += `<div class="lot" style="${pos({ x: lotLeft, y: lotTop, w: lotW })}"></div>`;
    html += `<div class="asphalt" style="${pos({ x: lotRight - 6, y: y1 - 48, w: roadLeft - lotRight + 12, h: 96 })}"></div>`;
    html += `<div class="asphalt" style="${pos({ x: roadRight - 4, y: yo - 42, w: 1000, h: 84 })}"></div>`;
    html += `<div class="psign" style="${pos({ x: lotLeft + 6, y: lotTop - 38 })}">P</div>`;
    html += `<div class="house" style="${pos({ x: houseLeft, y: houseTop, w: houseW, h: houseH })}"><div class="chimney"></div></div>`;

    // Bäume (feste Zufallszahlen, damit sie bei Resize gleich bleiben)
    let seed = 7;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    for (let y = 40; y < 5.15 * H; y += 60 + rnd() * 40) {
        for (const side of [-1, 1]) {
            if (rnd() < 0.25) continue;
            const rd = road.find(r => y >= r.top && y < r.bottom) ?? r0;
            const half = rd.w / 2;
            const maxOff = cx - half - 30;
            if (maxOff < 40) continue;
            const off = half + 30 + rnd() * maxOff * 0.9;
            const size = 26 + rnd() * 30;
            const x = cx + side * off;
            if (y < 1.05 * H) continue;                                 // Tunnel, Parkplatz und Haus freihalten
            if (side > 0 && Math.abs(y - yo) < 80) continue;            // Einfahrt freihalten
            const d = size.toFixed(0);
            html += `<div class="tree" style="${pos({ x: (x - size / 2).toFixed(0), y: (y - size / 2).toFixed(0), w: d, h: d })}"></div>`;
        }
    }
    kulissenLayer.innerHTML = html;

    // ----- Masse für das CSS: Weltgrösse, Tunnel, Wolkenbänke -----
    setzeVars(world, {
        "welt-h":   (6.4 * H) + "px",
        "rw":       r0.w.toFixed(0) + "px",             // Strassenbreite (Tunnelportal)
        "road-top": r0.top.toFixed(0) + "px",           // Beginn der Strasse (Tunnelportal)
        "bank-h":   (0.24 * H).toFixed(0) + "px",       // Höhe der Wolkenbänke
    });
    [r1, r2, r3].forEach((r, i) => setzeVars(world, {
        [`seam${i + 1}-y`]: r.top.toFixed(0) + "px",
        [`seam${i + 1}-w`]: r.w.toFixed(0) + "px",
    }));

    // ----- Fahrzeuge und ihre Bewegungen -----
    // typ = "car" oder "truck", lack = Endung der Farbklasse im CSS (zum Beispiel lack-coral)
    const defs = [];
    const add = (typ, lack, keys) => { const d = { typ, lack, keys }; defs.push(d); return d; };

    // Dekoration: geparkte Autos
    const bays = Math.floor(lotW / 70);
    for (const [i, lack] of [[2, "sand"], [4, "sage"]]) {
        if (i < bays) add("car", lack, [K(0, lotLeft + 35 + 70 * i, yP, 180)]);
    }

    // Auto 1 (Nebenstrasse): Parkplatz → Linkskurve → Ausfahrt → Rechtsabbiegen → Unfall
    const t1 = ZEIT.crash[0];
    const hero1 = add("car", "coral", [
        K(0, xLot, yP, 180),
        K(0.08, xLot, yP, 180),
        ...arc(0.105, 0.13, xLot + rad, aY0, rad, 180, 90, 0),
        ...arc(0.16, 0.185, xr, y1 + rad, rad, -90, 0, 180),
        K(t1, lane1, yc1, 180),
        K(t1 + 0.015, lane1 - 12, yc1 + 14, 198),
    ]);
    // Gegner 1: biegt aus der Seiteneinfahrt ein (Seitenaufprall)
    const xw = roadRight + 120;
    add("car", "teal", [
        K(0, xw, yo, 270),
        K(0.17, xw, yo, 270),
        K(t1, lane1 + 6, yo, 270),
        K(t1 + 0.015, lane1 - 14, yo + 8, 282),
    ]);

    // Auto 2 (Hauptstrasse): Frontalunfall mit Gegenverkehr
    const t2 = ZEIT.crash[1];
    const lane2 = cx - r1.w / 4, east2 = cx + r1.w / 4;
    const y2s = 2 * H + 0.26 * H, yc2 = 2 * H + 0.48 * H;     // Autos bleiben mind. 0,26 H von den Wolken über den Strassenwechseln entfernt
    const hero2 = add("car", "amber", [
        K(0, lane2, y2s, 180),
        K(P2, lane2, y2s, 180),
        K(t2, lane2, yc2, 180),
        K(t2 + 0.02, lane2 + 16, yc2 + 12, 160),
    ]);
    const opp2s = 2 * H + 0.74 * H;
    add("car", "card", [
        K(0, east2, opp2s, 0),
        K(P2, east2, opp2s, 0),
        K(t2 - 0.03, east2, yc2 + 130, 0),
        K(t2, lane2 + 8, yc2 + 90, -8),
        K(t2 + 0.02, lane2 + 20, yc2 + 102, 14),
    ]);

    // Auto 3 (Autostrasse): Auffahrunfall
    const t3 = ZEIT.crash[2];
    const lane3 = cx - r2.w / 4;
    const y3s = 3 * H + 0.26 * H, yc3 = 3 * H + 0.58 * H;
    const ease = [0, 0.109, 0.33, 0.63, 1];
    const hero3 = add("car", "coral", [
        K(0, lane3, y3s, 180),
        K(P3, lane3, y3s, 180),
        ...[1, 2, 3, 4].map(i => K(P3 + (t3 - P3) * i / 4, lane3, y3s + ease[i] * (yc3 - y3s), 180)),
        K(t3 + 0.02, lane3 - 8, yc3 + 8, 170),
    ]);
    add("car", "sand", [
        K(0, lane3, 3 * H + 0.45 * H, 180),
        K(P3, lane3, 3 * H + 0.45 * H, 180),
        K(t3 - 0.02, lane3, yc3 + 92, 180),
        K(t3, lane3, yc3 + 96, 180),
        K(t3 + 0.02, lane3 + 4, yc3 + 108, 183),
    ]);

    // Auto 4 (Autobahn): Stauende, Auffahrunfall mit Lastwagen und Folgeunfall
    const t4 = ZEIT.crash[3], t4b = ZEIT.crash4b;
    const outer = cx - r3.w * 0.375;
    const y5s = 4 * H + 0.28 * H, y4s = y5s + 190, yc4 = 4 * H + 0.85 * H;
    const yT = yc4 + 126, yTs = y4s + 250;
    const hero4 = add("car", "teal", [
        K(0, outer, y4s, 180),
        K(P4, outer, y4s, 180),
        ...[1, 2, 3, 4].map(i => K(P4 + (t4 - P4) * i / 4, outer, y4s + ease[i] * (yc4 - y4s), 180)),
        K(t4b, outer, yc4 + 10, 183),
        K(t4b + 0.015, outer + 6, yc4 + 22, 190),
    ]);
    add("car", "amber", [
        K(0, outer, y5s, 180),
        K(P4, outer, y5s, 180),
        ...[1, 2, 3, 4].map(i => K(P4 + (t4b - P4) * i / 4, outer, y5s + ease[i] * (yc4 - 86 - y5s), 180)),
    ]);
    add("truck", "", [
        K(0, outer, yTs, 180),
        K(P4, outer, yTs, 180),
        K(t4, outer, yT, 180),
        K(t4b, outer, yT + 14, 180),
    ]);

    fahrzeugLayer.innerHTML = "";
    for (const d of defs) {
        const el = document.createElement("div");
        el.className = d.typ === "truck" ? "veh truck" : `veh car lack-${d.lack}`;
        el.innerHTML = d.typ === "truck" ? truckSVG : carSVG;
        fahrzeugLayer.appendChild(el);
        d.el = el;
    }

    // Aufprall-Effekte (Position fest, Grösse/Drehung/Sichtbarkeit beim Scrollen)
    const events = [
        { p: ZEIT.crash[0], x: lane1 + 4, y: yc1 + 56 },
        { p: ZEIT.crash[1], x: lane2 + 4, y: yc2 + 50 },
        { p: ZEIT.crash[2], x: lane3,     y: yc3 + 48 },
        { p: ZEIT.crash[3], x: outer,     y: yc4 + 50 },
        { p: ZEIT.crash4b,  x: outer,     y: yc4 - 40 },
    ];
    const booms = events.map(ev => {
        const el = document.createElement("div");
        el.className = "boom";
        el.innerHTML = boomSVG;
        setzeVars(el, { x: ev.x.toFixed(1) + "px", y: ev.y.toFixed(1) + "px" });
        fahrzeugLayer.appendChild(el);
        return { ev, el };
    });

    tl = {
        vehicles: defs,
        heroes: [hero1, hero2, hero3, hero4],
        secTop: [0, 2 * H, 3 * H, 4 * H],
        camMax: 4.6 * H,
        booms,
    };
}


// =====================================================================
// 9. Kamera und Rendern beim Scrollen
// =====================================================================
function camFollow(k, p) {
    const y = pose(tl.heroes[k].keys, p).y;
    let f = 0.40;                                           // Auto steht bei 40 % der Bildhöhe
    if (k === 0) f = 0.62 + (0.40 - 0.62) * smoothStep((p - 0.17) / 0.05);
    let cam = y - f * H;
    cam = k === 0 ? Math.max(0, cam) : Math.max(tl.secTop[k], cam);
    return Math.min(cam, tl.camMax);
}

function camera(p) {
    for (let k = 0; k < ZEIT.pans.length; k++) {
        const [a, b] = ZEIT.pans[k];
        if (p >= a && p <= b) {
            const u = smoothStep((p - a) / (b - a));
            const from = camFollow(k, a), to = camFollow(k + 1, b);
            return from + (to - from) * u;
        }
    }
    let k = 0;
    for (let i = 1; i < PHASEN.length; i++) if (p > ZEIT.pans[i - 1][1]) k = i;
    return camFollow(k, p);
}

// Phase wechseln: Diagramm und Texte neu füllen
function setPhase(i) {
    phaseIdx = i;
    const { code, titel } = PHASEN[i];
    if (!proStrasse[code]) console.warn(`Strassenart ${code} (${nameVon(STRASSEN_NAMEN, code)}) kommt in den Daten nicht vor.`);
    const alle = werte(code, jahreAlle);
    if (chartL) {
        chartL.data.datasets[0].data = alle;
        chartL.update();
    }
    sumL.textContent = `Ø ${fmt(summe(alle) / alle.length)} Unfälle pro Jahr`;
    seasonBox.innerHTML = saisonText(i);
    capNum.textContent = `Unfall ${i + 1}`;
    capTitle.textContent = titel;
    capFacts.innerHTML = faktenText(i);
}

// Alles zeichnen, was vom Scrollfortschritt p abhängt (nur Zahlen, das Aussehen steht im CSS)
function render(p) {
    if (!tl) return;

    let k = 0;
    for (let i = 0; i < PHASEN.length; i++) if (p >= ZEIT.phaseStart[i]) k = i;
    if (k !== phaseIdx) setPhase(k);

    // Fahrzeuge
    for (const v of tl.vehicles) {
        const q = pose(v.keys, p);
        setzeVars(v.el, { x: q.x.toFixed(1) + "px", y: q.y.toFixed(1) + "px", rot: q.rot.toFixed(1) + "deg" });
    }

    // Aufprall-Effekte und Kamera-Wackeln
    let amp = 0;
    for (const b of tl.booms) {
        const t = p - b.ev.p;
        let s = 0, o = 0;
        if (t >= 0) {
            const grow = 1 - Math.pow(1 - Math.min(1, t / 0.012), 3);
            s = 0.2 + 0.9 * grow;
            o = 1 - smoothStep((t - 0.02) / 0.03);
            if (t < 0.02) amp += (1 - t / 0.02) * 8;
        }
        setzeVars(b.el, { sichtbar: o.toFixed(3), s: s.toFixed(3), rot: (Math.max(0, t) * 900).toFixed(1) + "deg" });
    }

    // Kamera: Welt verschieben
    const heroAus = 1 - smoothStep((p - ZEIT.heroFade[0]) / (ZEIT.heroFade[1] - ZEIT.heroFade[0]));   // 1 = Titel sichtbar, 0 = weg
    const dx = Math.sin(p * 5200) * amp, dy = Math.cos(p * 6100) * amp;
    setzeVars(world, {
        "kamera-x": dx.toFixed(1) + "px",
        "kamera-y": (-camera(p) + dy + startVersatz * heroAus).toFixed(1) + "px",
    });

    // Landingpage-Titel
    setzeVars(hero, { sichtbar: heroAus.toFixed(3) });
    hero.classList.toggle("ausgeblendet", heroAus <= 0.001);

    // Beschriftung: erst Titel, nach dem Aufprall die Fakten aus den Daten
    const ein = smoothStep((p - ZEIT.reveal[k]) / 0.02);
    setzeVars(caption, {
        "sichtbar": (ein * (1 - smoothStep((p - ZEIT.hide[k]) / 0.02))).toFixed(3),
        "fakten-sichtbar": ein.toFixed(3),
    });

    // Diagramme links/rechts erscheinen, sobald das Auto auf der Strasse ist
    const pa = smoothStep((p - 0.18) / 0.05).toFixed(3);
    setzeVars(panelL, { sichtbar: pa });
    setzeVars(panelR, { sichtbar: pa });
}

function progress() {
    const r = story.getBoundingClientRect();
    const len = r.height - window.innerHeight;
    return len > 0 ? clamp01(-r.top / len) : 0;
}

// Höchstens einmal pro Bild neu zeichnen
let ticking = false;
function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; render(progress()); });
}

let resizing = false;
function onResize() {
    if (resizing) return;
    resizing = true;
    requestAnimationFrame(() => { resizing = false; layout(); render(progress()); });
}

layout();
render(progress());
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onResize);


// =====================================================================
// 10. Filter mit der Anzahl Unfälle nach Auswahl
// =====================================================================
// Die Auswahlfelder werden aus den Daten gefüllt, gefiltert wird auf den Texten aus der Datenbank.
(function filterBauen() {
    const felder = {
        year:         $("#fJahr"),
        season:       $("#fSaison"),
        roadType:     $("#fStrasse"),
        accidentType: $("#fTyp"),
        severity:     $("#fSchwere"),
    };
    const zahl = $("#fZahl"), sub = $("#fSub"), balken = $("#fBar"), reset = $("#fReset");
    if (!zahl || Object.values(felder).some(f => !f)) return;

    const nZahl = e => Number(e.accidents) || 0;
    const gesamt = summe(data.map(nZahl));
    const summen = key => {
        const m = {};
        for (const e of data) m[e[key]] = (m[e[key]] || 0) + nZahl(e);
        return m;
    };
    const nachMenge = key => rangliste(summen(key)).map(([w]) => w);
    const fest = (key, reihe) => {
        const alle = Object.keys(summen(key));
        const stelle = w => { const i = reihe.findIndex(r => r.toLowerCase() === String(w).toLowerCase()); return i < 0 ? 99 : i; };
        return alle.sort((a, b) => stelle(a) - stelle(b));
    };
    const fuellen = (el, werte, alle) => {
        el.innerHTML = `<option value="">${alle}</option>` + werte.map(w => `<option value="${esc(w)}">${esc(w)}</option>`).join("");
    };
    fuellen(felder.year, Object.keys(summen("year")).sort((a, b) => b - a), "Alle Jahre");
    fuellen(felder.season, SAISON_REIHE, "Ganzes Jahr");
    fuellen(felder.roadType, fest("roadType", ["Nebenstrasse", "Hauptstrasse", "Autostrasse", "Autobahn", "Autobahnnebenanlage"]), "Alle Strassen");
    fuellen(felder.accidentType, nachMenge("accidentType"), "Alle Unfallarten");
    fuellen(felder.severity, fest("severity", SCHWERE_REIHE.map(c => SCHWERE_NAMEN[c].name)), "Alle Schweregrade");

    // Zahl läuft weich zum neuen Wert
    let angezeigt = 0, anim = 0;
    function zeigen(ziel) {
        cancelAnimationFrame(anim);
        const start = angezeigt, t0 = performance.now();
        const schritt = t => {
            const u = smoothStep((t - t0) / 450);
            angezeigt = start + (ziel - start) * u;
            zahl.textContent = fmt(angezeigt);
            if (u < 1) anim = requestAnimationFrame(schritt);
        };
        anim = requestAnimationFrame(schritt);
    }

    function aktualisieren() {
        const wahl = Object.entries(felder).map(([k, el]) => [k, el.value]).filter(([, v]) => v);
        const n = summe(data.filter(e => wahl.every(([k, v]) => String(e[k]) === v)).map(nZahl));
        zeigen(n);
        const anteil = gesamt ? n / gesamt : 0;
        setzeVars(balken, { anteil: Math.max(anteil * 100, n > 0 ? 1 : 0).toFixed(2) + "%" });
        sub.textContent = (wahl.length ? "für " + wahl.map(([, v]) => v).join(" · ") : "für alle Unfälle") +
            ` – ${prozent(anteil)} aller erfassten Unfälle`;
    }
    for (const el of Object.values(felder)) el.addEventListener("change", aktualisieren);
    reset.addEventListener("click", () => { for (const el of Object.values(felder)) el.value = ""; aktualisieren(); });
    aktualisieren();
})();
