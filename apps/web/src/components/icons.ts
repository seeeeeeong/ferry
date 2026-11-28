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
