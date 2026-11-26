const paths: Record<string, string> = {
  helm: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v8m0 4v8M2 12h8m4 0h8M5 5l5.5 5.5m3 3L19 19M5 19l5.5-5.5m3-3L19 5"/>',
  anchor:
    '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 10h8M3 14c0 4 4 5 9 8 5-3 9-4 9-8m-18 0 3 2m15-2-3 2"/>',
  volume:
    '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  settings:
    '<path d="m10 2 4 0 .6 2.5 2 .9 2.3-.8 2 3.5-1.7 1.8v2.8l1.7 1.9-2 3.5-2.4-.8-2 .9L14 21h-4l-.6-2.8-2-.9-2.4.8-2-3.5 1.7-1.9V10L3 8.2l2-3.5 2.3.8 2-.9z"/><circle cx="12" cy="11.7" r="3"/>',
  map: '<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15m8-12v15"/>',
  book: '<path d="M3 4c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2zM12 6v14"/>',
  chest:
    '<path d="M3 11V8c0-3 2-5 5-5h8c3 0 5 2 5 5v11H3zM3 11h18M7 4v15m10-15v15"/><rect x="10" y="9" width="4" height="5" rx="1"/>',
  ship: '<path d="M2 16c5 2 14 3 20-1l-4 6H7zM11 3v14M10 5 5 13h5zm3-1c0 4 3 6 4 9h-4zm0-2 5 1-5 2"/>',
  island:
    '<path d="M1 20c8-4 14-4 22 0M9 17c3-5 3-9 2-12m1 1c2-5 6-4 8-1-3-1-5 0-7 2m-2-1C7 2 4 3 2 7c4-2 6-1 8 0m2 0c4-1 7 1 8 5-3-3-5-4-8-4m-2-1c-3 0-5 2-6 5"/>',
  trophy:
    '<path d="M7 3h10v4c0 4-2 6-5 6s-5-2-5-6zM7 5H3v2c0 3 2 4 5 4m9-6h4v2c0 3-2 4-5 4m-4 2v5m-5 3h10m-8-3h6"/>',
  flag: '<path d="M5 22V3c5-3 9 3 15 0v10c-6 3-10-3-15 0"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  users:
    '<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-16a3 3 0 0 1 0 6m2 4c3 1 3 3 3 6"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v4"/>',
  screen: '<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"/>',
  pack: '<rect x="5" y="6" width="14" height="15" rx="3"/><path d="M9 6V4h6v2M8 14h8"/>',
  scroll:
    '<path d="M6 3h12c4 0 4 5 0 5h-2V6m0-3v15c0 4-7 4-7 0v-2H3v2c0 2 2 3 5 3"/>',
};
export const icon = (name: string, size = 20) =>
  '<svg class="ico" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (paths[name] || paths.helm) +
  "</svg>";
export const rose = (size = 44) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 80 80" fill="none" aria-hidden="true"><g stroke="currentColor"><circle cx="40" cy="40" r="26"/><circle cx="40" cy="40" r="22" stroke-dasharray="1 4"/>' +
  [0, 45, 90, 135, 180, 225, 270, 315]
    .map(
      (a, i) =>
        '<g transform="rotate(' +
        a +
        ' 40 40)"><path d="M40 ' +
        (i % 2 ? 16 : 3) +
        ' 45 35 40 40 35 35Z"/><path fill="currentColor" d="M40 ' +
        (i % 2 ? 16 : 3) +
        ' 40 40 35 35Z"/></g>',
    )
    .join("") +
  '<circle cx="40" cy="40" r="3" fill="currentColor"/></g></svg>';
