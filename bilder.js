// Schlichte Liniensymbole
const s = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICO = {
  heute: s('<rect x="3.5" y="3.5" width="17" height="7" rx="2"/><rect x="3.5" y="14" width="7" height="6.5" rx="2"/><rect x="13.5" y="14" width="7" height="6.5" rx="2"/>'),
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
ICO.standort = ICO.frei = ICO.strecke;
