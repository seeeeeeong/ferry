const svg = (body: string, attributes: string): string =>
  `<svg viewBox="0 0 24 24" ${attributes} aria-hidden="true">${body}</svg>`;

const STROKE =
  'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';

export const QR_ICON = svg(
  '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2M20 14v6h-6"/>',
  `${STROKE} stroke-width="1.8"`,
);

export const SEND_ICON = svg(
  '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  `${STROKE} stroke-width="2"`,
);

export const DOWNLOAD_ICON = svg(
  '<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v8m-3.5-3.5 3.5 3.5 3.5-3.5"/>',
  `${STROKE} stroke-width="1.8"`,
);

export const DONE_ICON = svg(
  '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.4 14.2-4-4 1.4-1.4 2.6 2.6 5.6-5.6 1.4 1.4-7 7Z"/>',
  'fill="currentColor"',
);

const glyph = (body: string): string =>
  svg(body, `${STROKE} stroke-width="1.6"`);

export const PHONE_ICON = glyph(
  '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.5 18.6h3"/>',
);

export const ANDROID_ICON = glyph(
  '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><circle cx="12" cy="5.2" r="0.7" fill="currentColor"/>',
);

export const TABLET_ICON = glyph(
  '<rect x="4" y="3" width="16" height="18" rx="2.4"/><path d="M10.5 18.2h3"/>',
);

export const LAPTOP_ICON = glyph(
  '<rect x="4.5" y="5" width="15" height="10.5" rx="1.6"/><path d="M2.5 18.5h19"/>',
);

export const FOLDER_ICON = glyph(
  '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
);

export const GLOBE_ICON = glyph(
  '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
);

export const CHECK_ICON = svg(
  '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  `${STROKE} stroke-width="2.6"`,
);

export const CLOSE_ICON = svg(
  '<path d="M6 6l12 12M18 6 6 18"/>',
  `${STROKE} stroke-width="2"`,
);

export const PLUS_ICON = glyph('<path d="M12 5v14M5 12h14"/>');

export const FIND_ICON = glyph(
  '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
);

export const DROP_ICON = glyph(
  '<path d="M12 4v12M6.5 10.5L12 16l5.5-5.5M5 20h14"/>',
);
