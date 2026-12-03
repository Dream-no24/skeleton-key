/** Inline SVG icons shared by both apps. Static strings only (no user input). */

const svg = (size: number, stroke: number, body: string): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICON = {
  file: svg(20, 2, '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>'),
  check: svg(18, 3, '<path d="m5 12 5 5 9-10"/>'),
  chev: svg(14, 2.4, '<path d="m9 6 6 6-6 6"/>'),
  download: svg(18, 2.4, '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/>'),
  calendar: svg(20, 2, '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4m6-4v4"/>'),
  globe: svg(20, 2, '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  mail: svg(20, 2, '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  fax: svg(20, 2, '<path d="M7 9V3h10v6M7 17H4V9h16v8h-3"/><rect x="7" y="14" width="10" height="7"/>'),
  mailbox: svg(20, 2, '<path d="M4 18V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v9zM4 18h16M12 18v3M9 10h6"/>'),
  phone: svg(20, 2, '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),
  building: svg(20, 2, '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>'),
} as const;

/** Header key logo. */
export const KEY_LOGO =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3 21 2m-3 3 3 3m-6 0 3 3"/></svg>';

/** Icon for a submission route method. */
export function routeIconSvg(method: string): string {
  switch (method) {
    case "online":
    case "qr":
      return ICON.globe;
    case "email":
      return ICON.mail;
    case "fax":
      return ICON.fax;
    case "mail":
      return ICON.mailbox;
    case "phone":
      return ICON.phone;
    case "in-person":
      return ICON.building;
    default:
      return ICON.file;
  }
}
