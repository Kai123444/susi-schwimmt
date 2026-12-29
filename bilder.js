// Zeichnungen und Symbole. Farben kommen aus style.css, damit Tag und Nacht passen.
const s = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICO = {
  heute: s('<path d="M2 17c2.5 0 2.5-1.8 5-1.8S9.5 17 12 17s2.5-1.8 5-1.8S19.5 17 22 17M2 21c2.5 0 2.5-1.8 5-1.8S9.5 21 12 21s2.5-1.8 5-1.8S19.5 21 22 21"/><circle cx="17.5" cy="8.5" r="2.5"/><path d="M4 12.5 9.5 6l4.5 5.5"/>'),
  verlauf: s('<path d="M4 20V11M10 20V5M16 20v-7M22 20H2"/>'),
  rennen: s('<path d="M5 22V3M5 4h13l-3 4.5 3 4.5H5"/>'),
  wissen: s('<path d="M12 6c-2-1.7-5-2-9-2v14c4 0 7 .3 9 2 2-1.7 5-2 9-2V4c-4 0-7 .3-9 2zM12 6v14"/>'),
  mehr: s('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'),
  ort: s('<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.3"/>'),
  zeit: s('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
  uhr: s('<rect x="6.5" y="6.5" width="11" height="11" rx="3"/><path d="M9 6.5 9.7 2h4.6l.7 4.5M9 17.5l.7 4.5h4.6l.7-4.5"/>'),
  haken: s('<path d="m5 12.5 4.5 4.5L19 7"/>'),
  weiter: s('<path d="m9 5 7 7-7 7"/>'),
  strecke: s('<path d="M2 9c3.3 0 3.3-2.5 6.7-2.5S12 9 15.3 9 18.7 6.5 22 6.5M2 17c3.3 0 3.3-2.5 6.7-2.5S12 17 15.3 17s3.4-2.5 6.7-2.5"/>'),
  tempo: s('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  technik: s('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>'),
  test: s('<circle cx="12" cy="14" r="8"/><path d="M12 14V9.5M9.5 2h5M12 2v4"/>'),
};
ICO.standort = ICO.strecke; ICO.frei = ICO.heute;

// Laubbäume als überlappende Kronen auf einer Uferlinie
const wald = (y, n, r, v) => Array.from({ length: n }, (_, i) => { const x = (i * 420) / (n - 1) - 10, k = r * (0.75 + ((i * v) % 7) / 10); return `<ellipse cx="${x.toFixed(0)}" cy="${(y - k * 0.75).toFixed(0)}" rx="${(k * 0.85).toFixed(0)}" ry="${k.toFixed(0)}"/>`; }).join("");
// Morgen am Kiessee: Himmel, Wald in zwei Ebenen, Nebel, Boje, Schwimmerin
export const see = (gross) => `<svg class="see" viewBox="0 0 400 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--himmel1)"/><stop offset="1" stop-color="var(--himmel2)"/></linearGradient><linearGradient id="wa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wasser1)"/><stop offset="1" stop-color="var(--wasser2)"/></linearGradient><linearGradient id="wv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wasser1)"/><stop offset=".6" stop-color="var(--wasser2)"/></linearGradient><linearGradient id="bo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff8a5c"/><stop offset=".55" stop-color="#ff5a30"/><stop offset="1" stop-color="#d83c14"/></linearGradient></defs>
<path d="M0 0h400v210H0z" fill="url(#hi)"/><circle cx="92" cy="166" r="27" fill="var(--sonne)"/>
<g fill="var(--wald1)">${wald(206, 21, 17, 3)}<path d="M0 192h400v20H0z"/></g><g fill="var(--wald2)" transform="translate(215 0)">${wald(212, 13, 21, 5)}<path d="M0 200h200v12H0z"/></g>
<path d="M0 196q70-9 150 0t250-3v16H0z" fill="var(--nebel)" opacity=".7"/>
<path d="M0 208h400v122H0z" fill="url(#wa)"/>
<path d="M64 214h58M72 222h42M80 231h28M86 240h14" stroke="var(--sonne)" stroke-width="3.5" stroke-linecap="round" opacity=".75"/>
<g fill="none" stroke="var(--glanz)" stroke-width="2.5" stroke-linecap="round" opacity=".6"><path d="M190 226h34M250 219h22M22 252h30M352 226h30M140 262h26"/></g>
${gross ? `<g transform="translate(286 158)"><ellipse cx="34" cy="98" rx="52" ry="7" fill="var(--tiefe)" opacity=".35"/><path d="M8 92 24 14q10-10 20 0l16 78q-26 13-52 0z" fill="url(#bo)"/><path d="m17 50 34 0 4 20q-21 8-42 0z" fill="#fff" opacity=".92"/><rect x="29" y="-4" width="10" height="13" rx="4" fill="#fff"/><circle cx="34" cy="-4" r="5" fill="#ffe27a"/></g>`
    : `<g transform="translate(330 186)"><ellipse cx="13" cy="37" rx="21" ry="3.5" fill="var(--tiefe)" opacity=".35"/><path d="M3 35 9 5q4-4 8 0l6 30q-10 5-20 0z" fill="url(#bo)"/><path d="M7 18h12l2 8q-8 3-16 0z" fill="#fff" opacity=".92"/></g>`}
<g transform="translate(${gross ? 120 : 176} 236)"><path d="M-62 27q30-9 70-5" stroke="#12313d" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M-2 21Q8-22 37-17q17 4 29 27" stroke="#12313d" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M2 12Q12-19 36-15" stroke="#3f7284" stroke-width="2.5" stroke-linecap="round" fill="none"/><circle cx="67" cy="13" r="5.5" fill="#e8b08e"/><ellipse cx="25" cy="17" rx="14" ry="12.5" fill="#e8b08e"/><path d="M10 17q0-17 16-17 13 0 14 12-14 2-22 11-8 1-8-6z" fill="#ffd23f"/><path d="M34 14h7" stroke="#12313d" stroke-width="4.5" stroke-linecap="round"/><path d="M-420 30q14-7 28 0${"t28 0".repeat(29)}v90H-420z" fill="url(#wv)"/><g fill="#fff"><circle cx="78" cy="20" r="3"/><circle cx="85" cy="12" r="2"/><circle cx="-66" cy="17" r="3"/><circle cx="-76" cy="9" r="2"/></g><path d="M56 31q11-6 25 0M-72 31q12-6 25 0" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></g></svg>`;

// Wochenring: zwei Pflichtteile, die dritte Einheit ist der innere Bonusring
export function ring(n) {
  const U = 2 * Math.PI * 40, t = U / 2 - 10, bogen = (i) => `<circle cx="50" cy="50" r="40" stroke-dasharray="${t} ${U - t}" stroke-dashoffset="${-(i * U) / 2 - 5}" class="${n > i ? "an" : ""}"/>`;
  const u = 2 * Math.PI * 28;
  return `<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="${n} von 2 Einheiten diese Woche${n > 2 ? ", Bonus geschafft" : ""}"><g transform="rotate(-90 50 50)">${bogen(0)}${bogen(1)}<circle cx="50" cy="50" r="28" class="bonus ${n > 2 ? "an" : ""}" stroke-dasharray="${n > 2 ? u : "2 6.8"}"/></g><text x="50" y="59">${n}</text></svg>`;
}
