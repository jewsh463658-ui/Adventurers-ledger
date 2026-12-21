/* icons.js - original SVG gear icons for the character app.
   Plain browser JS. Globals: itemIcon(item, size), itemIconId(item), ITEM_ICON_IDS.
   Glow strength follows --g = charges / chargesMax (0..1). */
(function (root) {
  'use strict';

  /* ---------- palettes ---------- */
  var RAR = {
    'common':    { m: ['#f7f9fb', '#b9c2cc', '#4b5563'], o: '#1f242b', g: '#dfe6ee' },
    'uncommon':  { m: ['#e9fff1', '#36c96f', '#0b4a27'], o: '#082b17', g: '#46f08c' },
    'rare':      { m: ['#eef6ff', '#3f8fff', '#0b2a66'], o: '#071a3d', g: '#4f9dff' },
    'very rare': { m: ['#f9efff', '#a95cff', '#35106b'], o: '#1f0a3d', g: '#bb7bff' },
    'legendary': { m: ['#fff7dd', '#ffa726', '#6b3604'], o: '#3a1d02', g: '#ffb13d' },
    'artifact':  { m: ['#fff1d6', '#ff4d2e', '#5c0a0a'], o: '#330606', g: '#ff5a36' }
  };
  var MAT = {
    m: ['#f1f4f7', '#a3adb8', '#3a414a'], // steel
    d: ['#c9d0d8', '#6b7480', '#262b31'], // dark steel
    l: ['#e6b98a', '#9a6236', '#3b2210'], // leather
    w: ['#e2b67f', '#8f5a2b', '#3a210c'], // wood
    p: ['#fff6dc', '#e3c88f', '#8a6a34'], // parchment
    g: ['#fff4bf', '#e8b22b', '#6e4a05'], // gold / brass
    k: ['#f2c94c', '#b07d12', '#4f3404'], // dark gold
    b: ['#ffe6b0', '#d28a3b', '#6a3610'], // bread
    c: ['#c9d3dd', '#5f7387', '#233040']  // cloth
  };
  var GRIP = ['#d7b08a', '#7a4b2a', '#2d180b'];
  var GOLD = ['#fff3c4', '#e0a526', '#5e3c06'];
  var RED = ['#ffd6d6', '#e8323c', '#5a0610'];
  var TEAL = ['#dffcff', '#27b8c9', '#0a4650'];
  var GLASS = ['#ffffff', '#d8eef7', '#7aa6b8'];
  var FLAME = ['#fffbe0', '#ffc23a', '#e2510f'];

  /* 4-point sparkle path */
  function st(x, y, r) {
    var k = r * 0.28;
    return 'M' + x + ' ' + (y - r) + 'L' + (x + k) + ' ' + (y - k) + 'L' + (x + r) + ' ' + y + 'L' + (x + k) + ' ' + (y + k) +
      'L' + x + ' ' + (y + r) + 'L' + (x - k) + ' ' + (y + k) + 'L' + (x - r) + ' ' + y + 'L' + (x - k) + ' ' + (y - k) + 'Z';
  }
  function arrow(c, y) {
    return '<path d="M' + c + ' ' + y + 'L' + (c + 3.2) + ' ' + (y + 7) + 'H' + (c - 3.2) + 'Z" fill="$M"/>' +
      '<rect x="' + (c - 1) + '" y="' + (y + 7) + '" width="2" height="26" fill="$S"/>' +
      '<path d="M' + (c - 1) + ' ' + (y + 27) + 'L' + (c - 4) + ' ' + (y + 35) + 'V' + (y + 29) + 'ZM' + (c + 1) + ' ' + (y + 27) +
      'L' + (c + 4) + ' ' + (y + 35) + 'V' + (y + 29) + 'Z" fill="$H"/>';
  }
  function coin(y) {
    return '<path d="M5 ' + y + 'V' + (y + 4) + 'A11 4 0 0 0 27 ' + (y + 4) + 'V' + y + 'Z" fill="$S"/>' +
      '<ellipse cx="16" cy="' + y + '" rx="11" ry="4" fill="$M"/>';
  }
  function hl(w, o) { return ' fill="none" stroke="$H" stroke-width="' + (w || 1.2) + '"' + (o ? ' opacity="' + o + '"' : ''); }
  function fa(w, o) { return ' fill="none" stroke="$D" stroke-width="' + (w || 1) + '" opacity="' + (o || 0.4) + '"'; }
  var HL = hl(), FAINT = fa();
  var NS = ' stroke="none"';
  var ROPE = 'M21 25a3 3 0 1 1 6 0a8 8 0 1 1 -16 0a13 13 0 1 1 26 0a18 18 0 1 1 -36 0';

  /* id: [mundane main material, mundane secondary material, body] */
  var ICONS = {
    sword: ['m', 'l', '<g transform="rotate(45 24 24)"><path d="M24 1L27.5 6V31H20.5V6Z" fill="$M"/><path d="M24 4V29"' + HL + '/>' +
      '<rect x="13" y="31" width="22" height="4.5" rx="2.2" fill="$S"/><rect x="21.8" y="35.5" width="4.4" height="9" rx="1.5" fill="$S"/>' +
      '<circle cx="24" cy="46" r="3" fill="$M"/></g>'],
    dagger: ['m', 'l', '<g transform="rotate(45 24 24)"><path d="M24 6C29 13 28.5 22 27 30H21C19.5 22 19 13 24 6Z" fill="$M"/>' +
      '<path d="M24 10V28"' + HL + '/><path d="M15 30H33L31 34H17Z" fill="$S"/><rect x="21.8" y="34" width="4.4" height="8" rx="1.5" fill="$S"/>' +
      '<path d="M24 41L27 44.5L24 48L21 44.5Z" fill="$M"/></g>'],
    axe: ['m', 'w', '<g transform="rotate(15 24 24)"><rect x="21.5" y="4" width="5" height="42" rx="2.5" fill="$S"/>' +
      '<path d="M26 7C33 5 41 9 43 17C44 23 41 28 36 30C33 26 30 24 26 23Z" fill="$M"/><path d="M33 7.8C40 10.5 42 17 40 25"' + HL + '/>' +
      '<path d="M21.5 10L14 13L21.5 18Z" fill="$M"/><path d="M21 4H27L24 0.5Z" fill="$M"/></g>'],
    mace: ['m', 'w', '<g transform="rotate(35 24 24)"><rect x="21.8" y="20" width="4.4" height="24" rx="2" fill="$S"/>' +
      '<path d="M22 36H26M22 39H26" stroke="$D" stroke-width=".8"/><circle cx="24" cy="45.5" r="2.6" fill="$M"/>' +
      '<path d="M24 2L28 6L33 5L32 10L36 14L32 18L33 23L28 22L24 26L20 22L15 23L16 18L12 14L16 10L15 5L20 6Z" fill="$M"/>' +
      '<circle cx="24" cy="14" r="4.5" fill="$H" opacity=".45"' + NS + '/></g>'],
    hammer: ['m', 'w', '<g transform="rotate(-30 24 24)"><rect x="21.8" y="12" width="4.4" height="34" rx="2" fill="$S"/>' +
      '<rect x="10" y="6" width="12" height="11" rx="2" fill="$M"/><path d="M26 8L44 11.5L26 15Z" fill="$M"/>' +
      '<rect x="20" y="3.5" width="8" height="16" rx="1.5" fill="$M"/><path d="M12 8.5H20"' + HL + '/></g>'],
    spear: ['m', 'w', '<g transform="rotate(45 24 24)"><rect x="22.6" y="15" width="2.8" height="33" rx="1.4" fill="$S"/>' +
      '<path d="M24 0C29 6 28.5 12 24 18C19.5 12 19 6 24 0Z" fill="$M"/><path d="M24 3V15"' + HL + '/>' +
      '<rect x="21.4" y="16.5" width="5.2" height="3.5" rx="1" fill="$M"/></g>'],
    bow: ['w', 'l', '<path d="M12 3C38 9 38 39 12 45L14.5 41C32 35 32 13 14.5 7Z" fill="$M"/>' +
      '<path d="M13.5 5V43" stroke="$H" stroke-width=".9"/><rect x="28.5" y="19" width="5" height="10" rx="2" fill="$S"/>'],
    crossbow: ['m', 'w', '<rect x="21" y="13" width="6" height="32" rx="2" fill="$S"/>' +
      '<path d="M3 17C12 8 36 8 45 17L42.5 20C34 13 14 13 5.5 20Z" fill="$M"/><path d="M5 19L24 27L43 19" fill="none" stroke="$H" stroke-width="1"/>' +
      '<path d="M22.8 24V5L24 1.5L25.2 5V24Z" fill="$M"/><rect x="19" y="31" width="10" height="3" rx="1" fill="$M"/>'],
    thrown: ['m', 'w', '<g transform="rotate(40 20 22)"><path d="M20 2L23 11H17Z" fill="$M"/>' +
      '<rect x="18.6" y="11" width="2.8" height="20" rx="1" fill="$S"/><path d="M20 26L27 37L20 34L13 37Z" fill="$H"/></g>' +
      '<circle cx="37" cy="37" r="6" fill="$M"/><path d="M34 35a3.5 3.5 0 0 1 4 -2"' + HL + '/>'],
    whip: ['l', 'w', '<path d="M17 32C27 18 45 21 40 33C36 42 21 40 25 29C28 21 38 14 45 5" fill="none" stroke="$D" stroke-width="4.6"/>' +
      '<path d="M17 32C27 18 45 21 40 33C36 42 21 40 25 29C28 21 38 14 45 5" fill="none" stroke="$M" stroke-width="2.6"/>' +
      '<path d="M3.5 41.5L15 30L19 34L7.5 45.5Z" fill="$S"/>'],
    staff: ['w', 'm', '<g transform="rotate(20 24 24)"><rect x="22" y="15" width="4" height="32" rx="2" fill="$M"/>' +
      '<path d="M24 0.5C31 0.5 33 8 30 12C28 15 26 15 26 17H22C22 13 17.5 12 17.5 7C17.5 3 21 0.5 24 0.5Z" fill="$S"/>' +
      '<circle cx="24.5" cy="7.5" r="3.4" fill="$L"/><rect x="21" y="17" width="6" height="3" rx="1" fill="$S"/>' +
      '<rect x="21.5" y="42" width="5" height="4" rx="1" fill="$S"/></g>'],
    wand: ['w', 'm', '<g transform="rotate(45 24 24)"><path d="M22.5 46H25.5L25 15H23Z" fill="$S"/>' +
      '<rect x="21.8" y="34" width="4.4" height="2.5" rx="1" fill="$M"/><rect x="22" y="13" width="4" height="3" rx="1" fill="$M"/>' +
      '<path d="' + st(24, 8, 8) + '" fill="$L"/></g>'],
    rod: ['m', 'g', '<g transform="rotate(45 24 24)"><rect x="21.3" y="13" width="5.4" height="31" rx="2" fill="$M"/>' +
      '<path d="M24 0L31 7.5L24 15L17 7.5Z" fill="$L"/><path d="M24 3L28 7.5L24 12"' + HL + '/>' +
      '<rect x="19.5" y="14" width="9" height="3.5" rx="1.5" fill="$S"/><rect x="19.5" y="27" width="9" height="3" rx="1.5" fill="$S"/>' +
      '<circle cx="24" cy="45" r="3.2" fill="$S"/></g>'],
    ring: ['g', 'k', '<path d="M10 30a14 14 0 1 0 28 0a14 14 0 1 0 -28 0ZM15 30a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z" fill="$M" fill-rule="evenodd"/>' +
      '<path d="M14.5 25a11 11 0 0 1 5 -6"' + hl(1.6) + '/><path d="M18 15H30L28 19H20Z" fill="$S"/>' +
      '<path d="M18 9L24 3L30 9L28 15.5H20Z" fill="$L"/><path d="M21 8.5L24 5.5"' + HL + '/>'],
    amulet: ['g', 'k', '<path d="M9 2C10 14 17 20 24 21C31 20 38 14 39 2" fill="none" stroke="$S" stroke-width="2.2" stroke-dasharray="3 1.6"/>' +
      '<circle cx="24" cy="22" r="2.6" fill="$M"/><circle cx="24" cy="34" r="12" fill="$M"/>' +
      '<circle cx="24" cy="34" r="8.5" fill="none" stroke="$H" stroke-width="1" opacity=".7"/><path d="M24 27.5L28.5 34L24 40.5L19.5 34Z" fill="$L"/>'],
    potion: ['m', 'w', '<rect x="19" y="2" width="10" height="6.5" rx="1.5" fill="$S"/>' +
      '<path d="M20 8H28V15C34 17 38 22 38 29A14 14 0 0 1 10 29C10 22 14 17 20 15Z" fill="$G" fill-opacity=".5"' + NS + '/>' +
      '<path d="M11 27.5C17 24.5 21 30.5 27 27.5C31 25.5 34 25.5 37 27.5A13 13 0 0 1 11 27.5Z" fill="$L"' + NS + '/>' +
      '<path d="M20 8H28V15C34 17 38 22 38 29A14 14 0 0 1 10 29C10 22 14 17 20 15Z" fill="none"/>' +
      '<path d="M15 22C16 19 18 18 20 17.5" stroke="#fff" stroke-width="2" fill="none" opacity=".75"/>' +
      '<circle cx="29" cy="35" r="1.6" fill="#fff" opacity=".55"' + NS + '/>'],
    elixir: ['m', 'w', '<rect x="19.5" y="1.5" width="9" height="5.5" rx="1.5" fill="$S"/>' +
      '<path d="M20.5 7H27.5V13L33 21V41A4 4 0 0 1 29 45H19A4 4 0 0 1 15 41V21L20.5 13Z" fill="$G" fill-opacity=".5"' + NS + '/>' +
      '<path d="M15.6 26C20 24 27 28 32.4 25.5V41A3.4 3.4 0 0 1 29 44.4H19A3.4 3.4 0 0 1 15.6 41Z" fill="$L"' + NS + '/>' +
      '<path d="M20.5 7H27.5V13L33 21V41A4 4 0 0 1 29 45H19A4 4 0 0 1 15 41V21L20.5 13Z" fill="none"/>' +
      '<path d="M18.5 22V38" stroke="#fff" stroke-width="2" opacity=".7"/>'],
    scroll: ['p', 'w', '<rect x="11" y="9" width="26" height="30" fill="$M"/><path d="M15 16H33M15 21H31M15 26H33M15 31H26"' + fa(1.3) + '/>' +
      '<rect x="7" y="5" width="34" height="7" rx="3.5" fill="$S"/><rect x="7" y="36" width="34" height="7" rx="3.5" fill="$S"/>' +
      '<circle cx="33" cy="36" r="4.5" fill="$L"/>'],
    book: ['l', 'k', '<rect x="10" y="37" width="29" height="8" rx="2" fill="$H"/>' +
      '<path d="M10 6A3 3 0 0 1 13 3H38A2 2 0 0 1 40 5V39A2 2 0 0 1 38 41H13A3 3 0 0 0 10 44Z" fill="$M"/>' +
      '<rect x="10" y="3" width="6" height="41" rx="2" fill="$S"/><path d="M28 13L34 22L28 31L22 22Z" fill="$L"/>' +
      '<path d="M28 8.5V11.5M28 32.5V35.5M19 22H21M35 22H37.5"' + HL + '/>'],
    cloak: ['c', 'g', '<path d="M24 3C15 3 12 10 13 17L5 45C13 42 19 45 24 43C29 45 35 42 43 45L35 17C36 10 33 3 24 3Z" fill="$M"/>' +
      '<path d="M24 8C19 8 17.5 13 18 18C20 21.5 28 21.5 30 18C30.5 13 29 8 24 8Z" fill="$D" opacity=".75"/>' +
      '<path d="M17 26L13 42M24 26V42M31 26L35 42"' + FAINT + '/><circle cx="24" cy="23" r="3" fill="$L"/>'],
    boots: ['l', 'w', '<path d="M13 5H29V27L39 31C42 32 43 34 43 37V41H11V30L13 27Z" fill="$M"/>' +
      '<rect x="11" y="3" width="20" height="7" rx="2" fill="$S"/><rect x="10" y="40" width="34" height="5" rx="2" fill="$D"/>' +
      '<path d="M29.5 27.5C31 30 35 31 39 31"' + HL + ' opacity=".7"/><path d="M15 15H27M15 20H27"' + FAINT + '/>'],
    gloves: ['l', 'm', '<path d="M14 36V22L9 15C8 13 10 11 12 12.5L16 17V8C16 5.5 19.5 5.5 19.5 8V18V5.5C19.5 3 23.5 3 23.5 5.5V18V6.5C23.5 4 27.5 4 27.5 6.5V19V9.5C27.5 7 31.5 7 31.5 9.5V27C31.5 30 34 32 34 36Z" fill="$M"/>' +
      '<path d="M16.5 23H31"' + HL + ' opacity=".7"/><rect x="13" y="34" width="22" height="11" rx="2" fill="$S"/><path d="M16 39.5H32"' + FAINT + '/>'],
    belt: ['g', 'l', '<path d="M2 19C15 25 33 25 46 19V28C33 34 15 34 2 28Z" fill="$S"/>' +
      '<rect x="16" y="17" width="16" height="17" rx="2.5" fill="none" stroke="$D" stroke-width="5.5"/>' +
      '<rect x="16" y="17" width="16" height="17" rx="2.5" fill="none" stroke="$M" stroke-width="3.2"/>' +
      '<path d="M24 25.5H34" stroke="$H" stroke-width="1.8"/><circle cx="39" cy="25" r="1" fill="$D"/><circle cx="43" cy="23.5" r="1" fill="$D"/>'],
    helm: ['m', 'k', '<path d="M7 36C7 15 14 5 24 5C34 5 41 15 41 36C41 41 37 44 33 44H15C11 44 7 41 7 36Z" fill="$M"/>' +
      '<path d="M11 21H37V25.5H27V37H21V25.5H11Z" fill="$D" opacity=".85"' + NS + '/><path d="M21.5 4C22.5 1 25.5 1 26.5 4V20H21.5Z" fill="$S"/>' +
      '<path d="M11 31C11.5 20 15 11 20 8"' + HL + ' opacity=".7"/>'],
    circlet: ['g', 'k', '<path d="M5 30L9 15L16 23L24 9L32 23L39 15L43 30C35 34 13 34 5 30Z" fill="$M"/>' +
      '<path d="M5 30C13 34 35 34 43 30V36C35 40 13 40 5 36Z" fill="$S"/><circle cx="24" cy="25" r="3.5" fill="$L"/>' +
      '<circle cx="9" cy="14" r="1.8" fill="$L"/><circle cx="39" cy="14" r="1.8" fill="$L"/><circle cx="24" cy="8" r="2" fill="$L"/>'],
    'armor-l': ['l', 'w', '<path d="M15 5L8 9L5 22L11 24L12 43H36L37 24L43 22L40 9L33 5C31 10 17 10 15 5Z" fill="$M"/>' +
      '<path d="M24 12V43"' + FAINT + '/><path d="M21 16L27 19M27 16L21 19M21 23L27 26M27 23L21 26M21 30L27 33M27 30L21 33" fill="none" stroke="$H" stroke-width="1.1"/>' +
      '<path d="M14 10L11 22M34 10L37 22" fill="none" stroke="$H" stroke-dasharray="2 2" opacity=".7"/><path d="M12 37H36"' + FAINT + '/>'],
    'armor-m': ['m', 'l', '<path d="M14 7C18 10 30 10 34 7L37 14L36 42C30 45 18 45 12 42L11 14Z" fill="$M"/>' +
      '<path d="M13 20a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0M13 26a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0M13 32a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0M13 38a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0a3 3 0 0 0 5.5 0"' + fa(1, .55) + '/>' +
      '<path d="M4 18C4 10 9 6 15 7L13 19Z" fill="$S"/><path d="M44 18C44 10 39 6 33 7L35 19Z" fill="$S"/>' +
      '<path d="M17 8C20 11.5 28 11.5 31 8"' + hl(1.5) + '/>'],
    'armor-h': ['m', 'd', '<path d="M3 22C2 12 8 6 16 7L17 20C12 19 7 20 3 22Z" fill="$M"/><path d="M45 22C46 12 40 6 32 7L31 20C36 19 41 20 45 22Z" fill="$M"/>' +
      '<path d="M15 8C19 11 29 11 33 8L35 28L32 36H16L13 28Z" fill="$M"/><path d="M15 36H33L35 41H13Z" fill="$S"/><path d="M13 41H35L34 46H14Z" fill="$S"/>' +
      '<path d="M24 12V35"' + hl(1.4) + '/><path d="M16 23C20 26 28 26 32 23"' + FAINT + '/>' +
      '<path d="M18 4H30L29 9.5C26 11 22 11 19 9.5Z" fill="$S"/><path d="M6 15C7 11 10 9 13 9"' + HL + '/>'],
    shield: ['w', 'm', '<path d="M24 3L41 8C41 26 35 37 24 45C13 37 7 26 7 8Z" fill="$M"/>' +
      '<path d="M24 7.5L37 11.5C36.5 26 32 34 24 40.5C16 34 11.5 26 11 11.5Z" fill="none" stroke="$H" stroke-width="1.2" opacity=".7"/>' +
      '<path d="M21.5 13H26.5V20H33V25H26.5V35H21.5V25H15V20H21.5Z" fill="$S"/>'],
    bag: ['l', 'w', '<path d="M17 10C17 3 31 3 31 10" fill="none" stroke="$D" stroke-width="4.6"/><path d="M17 10C17 3 31 3 31 10" fill="none" stroke="$S" stroke-width="2.6"/>' +
      '<path d="M9 19C9 13 12 11 16 11H32C36 11 39 13 39 19V40C39 43 37 45 34 45H14C11 45 9 43 9 40Z" fill="$M"/>' +
      '<path d="M9 19C9 13 12 11 16 11H32C36 11 39 13 39 19V27C33 30 15 30 9 27Z" fill="$S"/>' +
      '<rect x="21" y="25" width="6" height="7" rx="1.5" fill="$H"/><path d="M14 34V42M34 34V42"' + FAINT + '/>'],
    tools: ['m', 'w', '<g transform="rotate(-40 24 24)"><rect x="22" y="12" width="4" height="34" rx="2" fill="$S"/>' +
      '<path d="M14 5H34C34 9 31 12 27 12H21C17 12 14 9 14 5Z" fill="$M"/></g>' +
      '<g transform="rotate(40 24 24)"><rect x="22.6" y="6" width="2.8" height="28" rx="1" fill="$M"/>' +
      '<path d="M24 7C24 2 29.5 1.5 29.5 5.5" fill="none" stroke="$D" stroke-width="3.4"/><path d="M24 7C24 2 29.5 1.5 29.5 5.5" fill="none" stroke="$H" stroke-width="1.6"/>' +
      '<rect x="21" y="32" width="6" height="14" rx="2" fill="$S"/></g>'],
    instrument: ['w', 'l', '<g transform="rotate(30 24 24)"><rect x="21.8" y="3" width="4.4" height="22" rx="1" fill="$S"/>' +
      '<path d="M20.5 0.5H27.5L27 6H21Z" fill="$S"/><path d="M24 18C33 18 38 27 37 35C36 43 30 46 24 46C18 46 12 43 11 35C10 27 15 18 24 18Z" fill="$M"/>' +
      '<circle cx="24" cy="31" r="4" fill="$D" opacity=".8"/><rect x="19" y="38" width="10" height="2.5" rx="1" fill="$S"/>' +
      '<path d="M22.8 5V39M25.2 5V39" stroke="$H" stroke-width=".6"/></g>'],
    ammo: ['m', 'w', '<g transform="rotate(45 24 24)">' + arrow(17, 7) + arrow(24, 3) + arrow(31, 9) + '</g>'],
    gem: ['c', 'm', '<path d="M14 9H34L43 19L24 43L5 19Z" fill="$L"/>' +
      '<path d="M5 19H43M14 9L19 19L24 9L29 19L34 9M19 19L24 43L29 19" fill="none" stroke="$D" stroke-width=".9" opacity=".55"/>' +
      '<path d="M15 11L18 17H9Z" fill="#fff" opacity=".6"' + NS + '/>'],
    orb: ['m', 'k', '<path d="M13 46C13 40 17 38 24 38C31 38 35 40 35 46Z" fill="$S"/>' +
      '<circle cx="24" cy="21" r="16" fill="$R"/><path d="M14 22C16 14 26 12 30 18C33 23 27 28 22 25"' + hl(1.4, .7) + '/>' +
      '<ellipse cx="18" cy="13" rx="4" ry="2.5" fill="#fff" opacity=".6" transform="rotate(-35 18 13)"' + NS + '/>'],
    lantern: ['d', 'k', '<path d="M19 6C19 1 29 1 29 6" fill="none" stroke="$D" stroke-width="2.4"/><path d="M14 12L18 6H30L34 12Z" fill="$M"/>' +
      '<rect x="15" y="12" width="18" height="24" rx="2" fill="$G" fill-opacity=".45"' + NS + '/>' +
      '<path d="M24 17C28 22 29 26 27 30C26 32 22 32 21 30C19 26 21 22 24 17Z" fill="$F"' + NS + '/>' +
      '<rect x="15" y="12" width="18" height="24" rx="2" fill="none"/><path d="M18.5 12V36M29.5 12V36" stroke="$D" stroke-width="1.6"/>' +
      '<path d="M12 36H36L34 42H14Z" fill="$M"/>'],
    torch: ['d', 'w', '<g transform="rotate(20 24 24)"><path d="M21 20H27L25.5 46H22.5Z" fill="$S"/><rect x="20" y="19" width="8" height="5" rx="1" fill="$M"/>' +
      '<path d="M24 1C30 7 32 12 30 17C29 20 19 20 18 17C16 12 19 9 21 6C22 9 23 10 24 10C24 7 23 4 24 1Z" fill="$F"/></g>'],
    rope: ['b', 'l', '<g transform="translate(4 -1)"><path d="' + ROPE + '" fill="none" stroke="$D" stroke-width="5.6"/>' +
      '<path d="' + ROPE + '" fill="none" stroke="$M" stroke-width="3.6"/><path d="' + ROPE + '" fill="none" stroke="$D" stroke-width="3.6" stroke-dasharray="1 3" opacity=".35"/></g>'],
    coins: ['g', 'k', '<circle cx="33" cy="21" r="11" fill="$M"/><circle cx="33" cy="21" r="7.5" fill="none" stroke="$S" stroke-width="1.5"/>' +
      '<path d="M33 16L35 21L33 26L31 21Z" fill="$S"' + NS + '/>' + coin(38) + coin(33) + coin(28) + coin(23) +
      '<path d="M9 21.5C11 20.3 14 20 16 20"' + HL + '/>'],
    food: ['b', 'w', '<path d="M7 37H41V40C41 42 39 43 37 43H11C9 43 7 42 7 40Z" fill="$S"/>' +
      '<path d="M5 31C5 19 15 13 25 13C36 13 43 20 43 29C43 35 39 37 34 37H11C7 37 5 35 5 31Z" fill="$M"/>' +
      '<path d="M14 20L19 27M22 17L27 25M30 17L34 24" fill="none" stroke="$H" stroke-width="2" opacity=".85"/>'],
    key: ['g', 'k', '<g transform="rotate(40 24 24)"><path d="M16 10a8 8 0 1 0 16 0a8 8 0 1 0 -16 0ZM20.5 10a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z" fill="$M" fill-rule="evenodd"/>' +
      '<rect x="22.2" y="17" width="3.6" height="28" rx="1.2" fill="$M"/><path d="M25.8 35H31V38H28V40H31V43H25.8Z" fill="$M"/>' +
      '<rect x="20.5" y="17.5" width="7" height="3" rx="1" fill="$S"/></g>'],
    figurine: ['m', 'd', '<rect x="10" y="38" width="28" height="7" rx="1.5" fill="$S"/>' +
      '<path d="M32 37C39 37 41 30 37.5 26" fill="none" stroke="$D" stroke-width="4"/><path d="M32 37C39 37 41 30 37.5 26" fill="none" stroke="$M" stroke-width="2"/>' +
      '<path d="M17 38C14 30 16 23 20 20L18 9L23 14H27L32 9L30 20C34 23 35 30 32 38Z" fill="$M"/>' +
      '<circle cx="22" cy="18" r="1.3" fill="$L"' + NS + '/><circle cx="28" cy="18" r="1.3" fill="$L"' + NS + '/>'],
    deck: ['p', 'c', '<rect x="8" y="9" width="20" height="30" rx="3" fill="$S" transform="rotate(-14 18 24)"/>' +
      '<g transform="rotate(9 29 24)"><rect x="19" y="8" width="21" height="31" rx="3" fill="$M"/>' +
      '<rect x="22" y="11" width="15" height="25" rx="2" fill="none" stroke="$H" stroke-width="1" opacity=".7"/><path d="M29.5 16L32.5 23.5L29.5 31L26.5 23.5Z" fill="$L"/></g>'],
    gear: ['w', 'm', '<path d="M6 20C6 11 13 7 24 7C35 7 42 11 42 20Z" fill="$M"/><rect x="6" y="20" width="36" height="22" rx="2" fill="$M"/>' +
      '<rect x="10" y="7.5" width="4" height="34.5" fill="$S"/><rect x="34" y="7.5" width="4" height="34.5" fill="$S"/>' +
      '<path d="M6 25H42"' + fa(1, .6) + '/><rect x="20.5" y="21" width="7" height="8" rx="1.5" fill="$S"/><path d="M9 17C10 12 14 10 19 9.5"' + HL + '/>'],
    custom: ['p', 'd', '<path d="M24 4L34 12L32 41H16L14 12Z" fill="$M"/><path d="M24 15V31M19 19L29 26M29 19L19 26" fill="none" stroke="$H" stroke-width="1.7"/>' +
      '<rect x="12" y="40" width="24" height="5" rx="1.5" fill="$S"/><path d="' + st(40, 9, 6) + '" fill="$A"/><path d="' + st(8.5, 30, 4) + '" fill="$A"/>' +
      '<path d="' + st(38, 33, 2.6) + '" fill="$A"/>']
  };

  /* ---------- hero icons ---------- */
  var UC_PTS = '24,1 42,14 36,47 12,47 6,14';
  var SPIRAL = 'M22 30a2 2 0 1 1 4 0a5 5 0 1 1 -10 0a8 8 0 1 1 16 0a11 11 0 1 1 -22 0a14 14 0 1 1 28 0a17 17 0 1 1 -34 0';
  var HERO = {
    undercurrent: '<defs><linearGradient id="@a" x1=".2" y1="0" x2=".75" y2="1"><stop offset="0" stop-color="#f4ffff"/><stop offset=".35" stop-color="#9ff6ff"/>' +
      '<stop offset=".68" stop-color="#22aebd"/><stop offset="1" stop-color="#05323b"/></linearGradient>' +
      '<radialGradient id="@b" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#e6ffff"/><stop offset=".45" stop-color="#3cc9d6"/><stop offset="1" stop-color="#04303a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="@c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<clipPath id="@d"><polygon points="' + UC_PTS + '"/></clipPath></defs>' +
      '<g clip-path="url(#@d)"><polygon points="' + UC_PTS + '" fill="url(#@a)"/><ellipse cx="24" cy="30" rx="16" ry="15" fill="url(#@b)"/>' +
      '<g class="ii-sw"><path d="' + SPIRAL + '" fill="none" stroke="#eaffff" stroke-width="1.5" opacity=".8"/></g>' +
      '<g class="ii-sw2"><path d="' + SPIRAL + '" fill="none" stroke="#56e6f2" stroke-width="2.4" opacity=".45" transform="rotate(180 24 30)"/></g>' +
      '<circle class="ii-bub" cx="18" cy="40" r="1.3" fill="#fff"/><circle class="ii-bub ii-d2" cx="29" cy="42" r="1" fill="#fff"/><circle class="ii-bub ii-d3" cx="24" cy="44" r="1.6" fill="#dffeff"/>' +
      '<polygon points="24,1 42,14 24,19 6,14" fill="#fff" opacity=".3"/><polygon points="24,19 42,14 36,47 24,47" fill="#022a33" opacity=".2"/>' +
      '<rect class="ii-band" x="-14" y="0" width="12" height="48" fill="url(#@c)"/></g>' +
      '<polygon points="' + UC_PTS + '" fill="none" stroke="#0b4652" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M24 3.5L39.5 14.5" fill="none" stroke="#fff" stroke-width="1" opacity=".8"/>' +
      '<path class="ii-tw" d="' + st(40, 6, 5) + '" fill="#fff"/><path class="ii-tw ii-d2" d="' + st(8, 40, 3) + '" fill="#cffcff"/>',
    naivety: '<defs><radialGradient id="@a" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#ffd3ea" stop-opacity=".55"/>' +
      '<stop offset="1" stop-color="#c9b8ff" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="@b" x1=".5" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#ffe6f3"/><stop offset="1" stop-color="#f3acd3"/></linearGradient>' +
      '<radialGradient id="@c" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#c8f3ff"/><stop offset=".7" stop-color="#aecbff"/><stop offset="1" stop-color="#a08cff"/></radialGradient></defs>' +
      '<circle class="ii-halo" cx="24" cy="24" r="23.5" fill="url(#@a)"/>' +
      '<g class="ii-pet">' + [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) {
        return '<ellipse cx="24" cy="10.5" rx="4.8" ry="9" fill="url(#@b)" stroke="#e4a3cc" stroke-width=".8" transform="rotate(' + a + ' 24 24)"/>';
      }).join('') + '</g>' +
      '<path d="M24 12.5C29.5 18.5 33.5 23 33.5 28.5A9.5 9.5 0 0 1 14.5 28.5C14.5 23 18.5 18.5 24 12.5Z" fill="url(#@c)" stroke="#8f86e8" stroke-width=".9"/>' +
      '<ellipse cx="20.4" cy="27" rx="2.3" ry="3.1" fill="#fff"/><ellipse cx="27.6" cy="27" rx="2.3" ry="3.1" fill="#fff"/>' +
      '<circle cx="20.8" cy="27.7" r="1.25" fill="#5b4fb3"/><circle cx="28" cy="27.7" r="1.25" fill="#5b4fb3"/>' +
      '<circle cx="20.2" cy="26.4" r=".55" fill="#fff"/><circle cx="27.4" cy="26.4" r=".55" fill="#fff"/>' +
      '<ellipse cx="17.6" cy="31.6" rx="1.8" ry="1" fill="#ff9fcf" opacity=".55"/><ellipse cx="30.4" cy="31.6" rx="1.8" ry="1" fill="#ff9fcf" opacity=".55"/>' +
      '<path d="M18 19C19.5 17 21 15.5 22.5 14.5" fill="none" stroke="#fff" stroke-width="1.4" opacity=".9"/>' +
      '<path class="ii-tw" d="' + st(7, 8, 4) + '" fill="#fff"/><path class="ii-tw ii-d2" d="' + st(41.5, 11, 3) + '" fill="#fff4fb"/>' +
      '<path class="ii-tw ii-d3" d="' + st(39, 41, 3.4) + '" fill="#f1ecff"/>'
  };

  var IDS = Object.keys(ICONS).concat(Object.keys(HERO));

  /* ---------- name -> icon rules (order matters) ---------- */
  var RULES = [
    [/undercurrent/i, 'undercurrent'], [/naiv/i, 'naivety'],
    [/shield\b/i, 'shield'],
    [/scroll/i, 'scroll'],
    [/potion|draught|philter/i, 'potion'],
    [/elixir|\boil\b|vial|flask|perfume|\bink\b|poison|antitoxin|acid|alchemist|holy water|salve|ointment|dust of/i, 'elixir'],
    [/tome|book|manual|grimoire|libram|codex|journal|ledger/i, 'book'],
    [/wand/i, 'wand'], [/\brod\b|scepter|sceptre/i, 'rod'], [/staff/i, 'staff'],
    [/half plate|breastplate|scale mail|chain shirt|\bhide\b|spiked armor/i, 'armor-m'],
    [/ring mail|chain mail|efreeti chain|splint|\bplate\b|full plate/i, 'armor-h'],
    [/padded|studded|leather armor|elven chain|jerkin/i, 'armor-l'],
    [/arrow|\bbolts?\b|bullets?|needles?|ammunition|quiver/i, 'ammo'],
    [/crossbow/i, 'crossbow'], [/\b(long|short|oath)?bow\b/i, 'bow'],
    [/dagger|knife|sickle|kukri|stiletto/i, 'dagger'],
    [/sword|blade|scimitar|rapier|sabre|saber|katana|brand\b|vorpal|falchion|cutlass|avenger|defender/i, 'sword'],
    [/axe|hatchet/i, 'axe'],
    [/war ?pick|hammer|maul/i, 'hammer'],
    [/mace|club|flail|morningstar|cudgel/i, 'mace'],
    [/spear|trident|pike|glaive|halberd|javelin|lance|polearm|partisan/i, 'spear'],
    [/sling|dart|shuriken|throwing|boomerang/i, 'thrown'],
    [/whip/i, 'whip'],
    [/\bnet\b|rope|\bchain\b|grappling|cord/i, 'rope'],
    [/\bring\b/i, 'ring'],
    [/amulet|periapt|necklace|medallion|pendant|talisman|locket|brooch|scarab|\btorc\b|charm|holy symbol|emblem|reliquary|phylactery/i, 'amulet'],
    [/torch|candle/i, 'torch'], [/lantern|lamp/i, 'lantern'],
    [/cloak|robe|cape|mantle|vestment|wings|clothes|tunic|blanket/i, 'cloak'],
    [/boots|slippers|shoes|sandals|greaves/i, 'boots'],
    [/glove|gauntlet|bracer|vambrace/i, 'gloves'],
    [/belt|girdle|sash/i, 'belt'],
    [/circlet|crown|tiara|headband|diadem/i, 'circlet'],
    [/helm|\bhat\b|\bcap\b|hood|mask|goggles|lenses|eyes of/i, 'helm'],
    [/deck|cards?\b|tarokka|gaming set|dice/i, 'deck'],
    [/bag|pack|haversack|pouch|sack|satchel|portable hole|purse/i, 'bag'],
    [/tools|\bkit\b|supplies|utensils|crowbar|shovel|lockpick|\bpick\b|tinker/i, 'tools'],
    [/lute|lyre|flute|horn|drum|harp|pipes|viol|instrument|shawm|dulcimer|bell|chime|ocarina/i, 'instrument'],
    [/\borb\b|sphere|globe|crystal ball/i, 'orb'],
    [/gem|stone|pearl|crystal|shard|jewel|diamond|ruby|emerald|sapphire|ioun|opal|amber|geode|pebble|tooth|fang/i, 'gem'],
    [/coin|\bgold\b|silver piece|platinum|\bgp\b|treasure|copper|electrum|hoard/i, 'coins'],
    [/ration|food|bread|meal|feast|beans?\b|berry|apple|cheese|jerky|waterskin|\bale\b|wine|biscuit/i, 'food'],
    [/\bkey\b|lock\b/i, 'key'],
    [/figurine|statuette|idol|totem|doll|carving/i, 'figurine'],
    [/chest|crate|\bbox\b|coffer|casket/i, 'gear']
  ];
  var MAGIC_KINDS = { Wand: 1, Potion: 1, Ring: 1, Rod: 1, Scroll: 1, Staff: 1, Weapon: 1, Armor: 1, Wondrous: 1 };
  var KIND_DIRECT = { Wand: 'wand', Ring: 'ring', Rod: 'rod', Staff: 'staff', Scroll: 'scroll' };

  function match(s) {
    if (!s) return null;
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(s)) return RULES[i][1];
    return null;
  }

  function itemIconId(item) {
    item = item || {};
    if (item.icon && (ICONS[item.icon] || HERO[item.icon])) return item.icon;
    var n = String(item.n || item.name || ''), base = String(item.base || ''), kind = String(item.kind || '');
    if (/undercurrent/i.test(n)) return 'undercurrent';
    if (/naiv/i.test(n)) return 'naivety';
    if (KIND_DIRECT[kind]) return KIND_DIRECT[kind];
    if (kind === 'Potion') return /oil|elixir|philter|salve|ointment/i.test(n) ? 'elixir' : 'potion';
    var id = match(base) || match(n);
    if (id) return id;
    var t = String(item.type || '').toLowerCase(), k = kind.toLowerCase();
    if (k === 'shield' || t === 'shield') return 'shield';
    if (t === 'light') return 'armor-l';
    if (t === 'heavy') return 'armor-h';
    if (t === 'medium' || k === 'armor') return 'armor-m';
    var cat = String(item.cat || '');
    if (/ranged/i.test(cat)) return 'bow';
    if (/melee/i.test(cat) || k === 'weapon') return 'sword';
    if (k === 'wondrous' || k === 'custom') return 'custom';
    return 'gear';
  }

  function rarityOf(item) {
    var r = String(item.rarity || '').toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
    if (r === 'veryrare') r = 'very rare';
    return RAR[r] ? r : '';
  }

  /* ---------- CSS (injected once) ---------- */
  var CSS =
    '.ii{display:inline-block;flex:none;line-height:0;vertical-align:middle}' +
    '.ii svg{display:block;overflow:visible}' +
    '.ii-m{filter:drop-shadow(0 0 calc(1px + 9px*var(--g)) var(--gc))}' +
    '.ii-c{opacity:calc(.45 + .55*var(--g))}' +
    '.ii-m svg{animation:ii-sh 3.6s ease-in-out infinite}' +
    '.ii-e svg{filter:grayscale(.75) brightness(.85);animation:none}' +
    '@keyframes ii-sh{0%,100%{filter:brightness(1)}50%{filter:brightness(1.2) saturate(1.12)}}' +
    '.ii-uc{filter:drop-shadow(0 0 calc(3px + 15px*var(--g)) #7ff3ff) drop-shadow(0 0 calc(1px + 4px*var(--g)) #effeff)}' +
    '.ii-nv{filter:drop-shadow(0 0 calc(3px + 13px*var(--g)) #ffc4e6) drop-shadow(0 0 calc(1px + 5px*var(--g)) #dccfff)}' +
    '.ii-uc svg,.ii-nv svg{animation:ii-sh 5s ease-in-out infinite}' +
    '.ii-sw{animation:ii-spin 9s linear infinite;transform-origin:24px 30px}' +
    '.ii-sw2{animation:ii-spin 15s linear infinite reverse;transform-origin:24px 30px}' +
    '.ii-band{animation:ii-band 4.8s ease-in-out infinite}' +
    '.ii-bub{animation:ii-rise 3.4s ease-in infinite;opacity:0}' +
    '.ii-tw{animation:ii-tw 2.6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}' +
    '.ii-d2{animation-delay:-1.1s}.ii-d3{animation-delay:-2.2s}' +
    '.ii-pet{animation:ii-spin 40s linear infinite;transform-origin:24px 24px}' +
    '.ii-halo{animation:ii-halo 3.8s ease-in-out infinite;transform-origin:24px 24px}' +
    '@keyframes ii-spin{to{transform:rotate(360deg)}}' +
    '@keyframes ii-band{0%{transform:translateX(0) skewX(-20deg)}55%,100%{transform:translateX(74px) skewX(-20deg)}}' +
    '@keyframes ii-rise{0%{transform:translateY(0);opacity:0}25%{opacity:.9}100%{transform:translateY(-24px);opacity:0}}' +
    '@keyframes ii-tw{0%,100%{transform:scale(.55);opacity:.45}50%{transform:scale(1.15);opacity:1}}' +
    '@keyframes ii-halo{0%,100%{transform:scale(.9);opacity:.75}50%{transform:scale(1.04);opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.ii svg,.ii svg *{animation:none!important}.ii-bub{opacity:0}}';
  var injected = false;
  function inject() {
    if (injected || typeof document === 'undefined' || !document.head) return;
    injected = true;
    if (document.getElementById && document.getElementById('ii-css')) return;
    var s = document.createElement('style');
    s.id = 'ii-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  var seq = 0;
  function grad(id, c, radial) {
    var stops = '<stop offset="0" stop-color="' + c[0] + '"/><stop offset=".45" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/>';
    return radial
      ? '<radialGradient id="' + id + '" cx=".38" cy=".32" r=".75">' + stops + '</radialGradient>'
      : '<linearGradient id="' + id + '" x1=".2" y1="0" x2=".8" y2="1">' + stops + '</linearGradient>';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function itemIcon(item, size) {
    item = item || {};
    size = +size > 0 ? +size : 44;
    inject();
    var id = itemIconId(item);
    var hero = HERO[id];
    var rar = rarityOf(item);
    var cm = +item.chargesMax || 0;
    var ch = item.charges == null || item.charges === '' ? cm : +item.charges;
    var magic = !!(hero || MAGIC_KINDS[item.kind] || rar || cm > 0);
    var g = cm > 0 ? Math.max(0, Math.min(1, ch / cm)) : (hero ? 0.85 : magic ? 0.6 : 0);
    var p = 'ii' + (++seq) + '_';
    var body, cls = 'ii', gc;

    if (hero) {
      cls += id === 'undercurrent' ? ' ii-uc' : ' ii-nv';
      gc = id === 'undercurrent' ? '#7ff3ff' : '#ffc4e6';
      body = hero.replace(/@/g, p);
    } else {
      var spec = ICONS[id], pal = magic ? RAR[rar || 'common'] : null;
      var M = magic ? pal.m : MAT[spec[0]];
      var S = magic ? ((rar === 'legendary' || rar === 'artifact') ? GOLD : GRIP) : MAT[spec[1]];
      var L = (id === 'potion' && (!magic || /heal|vitality|regenerat|cure/i.test(item.n || '') || !rar)) ? RED
        : magic ? ['#ffffff', pal.g, pal.m[2]] : (id === 'elixir' ? ['#fff3c4', '#e0a526', '#6b4304'] : TEAL);
      var tok = { M: M, S: S, L: L, G: GLASS, F: FLAME, R: L };
      var defs = '';
      body = spec[2].replace(/\$([MSLGFRHDA])/g, function (_, t) {
        if (t === 'H') return M[0];
        if (t === 'D') return magic ? pal.o : '#1b1f24';
        if (t === 'A') return magic ? pal.g : '#ffffff';
        var gid = p + t;
        if (defs.indexOf('id="' + gid + '"') < 0) defs += grad(gid, tok[t], t === 'R');
        return 'url(#' + gid + ')';
      });
      body = (defs ? '<defs>' + defs + '</defs>' : '') +
        '<g stroke="' + (magic ? pal.o : '#1b1f24') + '" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">' + body + '</g>';
      gc = magic ? pal.g : 'transparent';
      if (magic) cls += ' ii-m';
    }
    if (cm > 0) cls += ' ii-c';
    if (cm > 0 && ch <= 0) cls += ' ii-e';
    var label = esc(item.n || item.name || id);
    return '<span class="' + cls + '" data-icon="' + id + '" style="--g:' + g.toFixed(3) + ';--gc:' + gc + ';width:' + size + 'px;height:' + size + 'px">' +
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="' + size + '" height="' + size + '" role="img" aria-label="' + label + '">' +
      body + '</svg></span>';
  }

  root.itemIcon = itemIcon;
  root.itemIconId = itemIconId;
  root.ITEM_ICON_IDS = IDS;
})(typeof window !== 'undefined' ? window : this);
