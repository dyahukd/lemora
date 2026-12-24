'use strict';

/* =====================================================================
   Garment drawings
   Items without a photo get an illustration, tinted with their own color.
   ===================================================================== */
const Art = (() => {
  const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (hex, target, amount) => {
    const a = toRgb(hex), b = toRgb(target);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amount)
      .toString(16).padStart(2, '0')).join('');
  };
  const luminance = hex => {
    const [r, g, b] = toRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  };

  /* c = cloth, l = light side, d = fold line, e = edge, k = contrast detail */
  const shades = hex => {
    const isDark = luminance(hex) < 0.36;
    return {
      c: hex,
      l: mix(hex, '#ffffff', isDark ? 0.12 : 0.3),
      s: mix(hex, '#1d2a2f', isDark ? 0.25 : 0.1),
      d: isDark ? mix(hex, '#ffffff', 0.26) : mix(hex, '#1d2a2f', 0.24),
      e: isDark ? mix(hex, '#000000', 0.3) : mix(hex, '#1d2a2f', 0.32),
      k: isDark ? '#e9e4d6' : mix(hex, '#1d2a2f', 0.55)
    };
  };

  const line = (d, color, width = 1.4) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const body = (d, s, fill = s.c) =>
    `<path d="${d}" fill="${fill}" stroke="${s.e}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const dot = (x, y, color, r = 1.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;

  const teeShape = 'M43 21C48 31 72 31 77 21L96 30L109 55L93 63L89 56C89 76 89 94 91 111Q60 117 29 111C31 94 31 76 31 56L27 63L11 55L24 30Z';
  const longShape = 'M44 19L76 19L95 28Q105 60 110 95L97 99L88 57C88 78 89 96 90 115L30 115C31 96 32 78 32 57L23 99L10 95Q15 60 25 28Z';

  const shapes = {
    tee: s => body(teeShape, s)
      + line('M43 21C46 35 74 35 77 21', s.d, 1.6)
      + line('M31 56C32 50 31 44 30 40M89 56C88 50 89 44 90 40', s.d)
      + line('M15 52L29 59M105 52L91 59M30 106Q60 112 90 106', s.d, 1.1)
      + line('M42 72Q46 86 43 98M76 66Q72 80 77 96', s.s, 2),

    /* The item color goes on the stripes; the cloth itself stays off-white. */
    stripedTee: s => body(teeShape, { ...s, e: '#a9a493' }, '#f6f2e6')
      + [46, 57, 68, 79, 90, 101].map(y => line(`M${y < 56 ? 30.5 : 32} ${y}Q60 ${y + 5} ${y < 56 ? 89.5 : 88} ${y}`, s.c, 3.2)).join('')
      + line('M43 21C46 35 74 35 77 21', s.c, 2)
      + line('M31 56C32 50 31 44 30 40M89 56C88 50 89 44 90 40', '#c9c3b0')
      + line('M15 52L29 59M105 52L91 59', s.c, 2),

    shirt: s => body(longShape, s)
      + `<path d="M48 19L60 33L72 19Q60 25 48 19Z" fill="${s.s}"/>`
      + body('M46 17L60 33L49 42L39 22Z', s, s.l) + body('M74 17L60 33L71 42L81 22Z', s, s.l)
      + line('M60 33L60 115', s.d) + [48, 62, 76, 90, 104].map(y => dot(63, y, s.k)).join('')
      + line('M70 56L82 56L82 68L76 72L70 68Z', s.d, 1.2)
      + line('M12 88L24 92M108 88L96 92', s.d) + line('M42 70Q46 88 42 104', s.s, 2),

    blouse: s => body('M46 21Q60 30 74 21L88 27C107 32 113 52 105 67Q96 70 89 63C89 80 92 97 96 113Q60 121 24 113C28 97 31 80 31 63Q24 70 15 67C7 52 13 32 32 27Z', s)
      + line('M31 63C33 52 33 42 32 34M89 63C87 52 87 42 88 34', s.d)
      + line('M18 62Q24 64 30 59M102 62Q96 64 90 59', s.d, 1.2)
      + line('M42 48Q45 80 39 110M78 48Q75 80 81 110M60 52L60 112', s.s, 2)
      + body('M60 31C50 21 40 26 43 34C46 40 55 38 60 31ZM60 31C70 21 80 26 77 34C74 40 65 38 60 31Z', s, s.l)
      + body('M58 32L50 56L55 54L60 35L66 55L71 57L62 32Z', s, s.l) + dot(60, 32, s.d, 3.2),

    cardigan: s => body(longShape, s)
      + `<path d="M46 19L60 58L74 19Q60 27 46 19Z" fill="${mix(s.c, '#1d2a2f', 0.36)}"/>`
      + line('M45 19L60 59L60 115M75 19L60 59', s.d, 3.4)
      + [68, 80, 92, 104].map(y => dot(60, y, s.k, 2)).join('')
      + line('M31 107L89 107', s.d) + [36, 42, 48, 54, 66, 72, 78, 84].map(x => line(`M${x} 108L${x} 114`, s.d, 1)).join('')
      + line('M37 82L51 82L51 97L37 97ZM69 82L83 82L83 97L69 97Z', s.d, 1.2)
      + line('M11 89L24 93M109 89L96 93', s.d),

    blazer: s => body('M43 17L77 17L97 26Q107 60 111 98L97 102L89 60C89 82 91 100 94 118L62 120L60 114L58 120L26 118C29 100 31 82 31 60L23 102L9 98Q13 60 23 26Z', s)
      + `<path d="M46 17L60 62L74 17Q60 23 46 17Z" fill="${mix(s.c, '#ffffff', 0.72)}"/>`
      + body('M45 16L60 64L42 48L46 41L35 37L38 20Z', s, s.l) + body('M75 16L60 64L78 48L74 41L85 37L82 20Z', s, s.l)
      + line('M60 64L60 114', s.d) + dot(63, 72, s.k, 2.2) + dot(63, 84, s.k, 2.2)
      + body('M34 88L51 90L51 95L34 93Z', s, s.s) + body('M86 88L69 90L69 95L86 93Z', s, s.s)
      + line('M70 56L81 54', s.k, 2),

    trousers: s => body('M39 13L81 13C86 45 92 84 95 118L66 119L60 52L54 119L25 118C28 84 34 45 39 13Z', s)
      + line('M38 21L82 21', s.d) + line('M60 21L60 52M60 24C66 26 66 36 60 40', s.d, 1.2)
      + line('M46 26C44 58 42 88 40 117M74 26C76 58 78 88 80 117', s.d, 1.3)
      + line('M40 26L36 40M80 26L84 40', s.d) + dot(63, 17, s.k, 1.6),

    jeans: s => body('M39 13L81 13C84 44 86 84 87 118L66 119L60 50L54 119L33 118C34 84 36 44 39 13Z', s)
      + line('M38 21L82 21', s.d) + line('M60 21L60 50M60 24C67 27 66 37 60 41', '#d8a860', 1.2)
      + line('M41 23C42 33 49 33 53 22M79 23C78 33 71 33 67 22', '#d8a860', 1.2)
      + `<path d="M42 60Q48 76 44 94M78 60Q72 76 76 94" fill="none" stroke="${s.l}" stroke-width="7" stroke-linecap="round" opacity=".55"/>`
      + line('M34 112L54 113M66 113L86 112', '#d8a860', 1.2) + dot(63, 17, '#d8a860', 1.8),

    pleatedSkirt: s => body('M42 17L78 17L79 26C88 54 98 84 104 108Q60 121 16 108C22 84 32 54 41 26Z', s)
      + [[44, 24], [50, 39], [56, 53], [64, 67], [70, 81], [76, 96]].map(([a, b]) => line(`M${a} 27L${b} 111`, s.d, 1.5)).join('')
      + [[47, 31], [53, 46], [60, 60], [67, 74], [73, 89]].map(([a, b]) => line(`M${a} 27L${b} 112`, s.s, 2.6)).join('')
      + line('M41 26L79 26', s.d, 1.6),

    skirt: s => body('M43 21L77 21L79 30C84 54 91 80 95 104Q60 113 25 104C29 80 36 54 41 30Z', s)
      + line('M41 30L79 30', s.d) + line('M60 30L60 108', s.d)
      + [25.5, 42, 56, 70, 84].map(y => dot(63.5, y, s.k, 1.9)).join('')
      + line('M44 38L41 50L51 52M76 38L79 50L69 52', s.d, 1.2) + line('M27 99Q60 107 93 99', s.d, 1.1),

    wrapDress: s => body('M43 13L60 41L77 13L93 23Q99 35 100 47L85 51L81 41L79 60C86 80 94 100 99 116Q60 127 21 116C26 100 34 80 41 60L39 41L35 51L20 47Q21 35 27 23Z', s)
      + line('M77 13L60 41L42 58M43 13L60 41', s.d, 1.6)
      + line('M41 60L79 60M41 64L80 64', s.d, 1.2)
      + line('M50 66C58 82 66 100 72 121', s.d, 1.6)
      + line('M34 86Q32 102 28 115M84 78Q86 98 90 115', s.s, 2.2)
      + body('M47 62C38 55 33 60 37 66C40 69 45 66 47 62ZM47 62C44 74 40 82 35 88L40 89Q48 78 49 63Z', s, s.l) + dot(47, 62, s.d, 2.4),

    sundress: s => line('M47 11L45 29M73 11L75 29', s.e, 3)
      + body('M42 28Q51 24 60 30Q69 24 78 28L77 56C85 76 93 98 98 113Q60 125 22 113C27 98 35 76 43 56Z', s)
      + line('M43 56Q60 61 77 56', s.d, 1.6) + line('M26 101Q60 112 94 101', s.d, 1.6)
      + line('M50 60L43 104M60 61L60 107M70 60L77 104', s.s, 2)
      + [[50, 42], [60, 46], [70, 42], [38, 86], [52, 84], [68, 84], [82, 86], [46, 72], [74, 72], [60, 74], [53, 97], [68, 97]]
        .map(([x, y]) => dot(x, y, s.l, 1.9)).join(''),

    sneakers: s => {
      const shoe = body('M15 50C14 42 14 33 17 26Q24 31 35 25L46 21Q56 36 78 41C92 44 98 47 99 56L99 58L15 58Z', s)
        + `<path d="M15 57L99 57Q101 66 95 66L20 66Q14 66 15 57Z" fill="${mix(s.c, '#ffffff', 0.6)}" stroke="${s.e}" stroke-width="1.6" stroke-linejoin="round"/>`
        + line('M46 21L38 45M50 28L44 32M55 33L49 38M61 37L55 43', s.d, 2)
        + line('M78 41Q74 49 78 57', s.d) + line('M17 42Q26 44 30 57', s.d);
      return `<g transform="translate(6 -8)">${shoe}</g><g transform="translate(0 48)">${shoe}</g>`;
    },

    loafers: s => {
      const shoe = body('M33 14C19 14 14 34 17 56C18 74 18 90 20 102C22 116 44 116 46 102C48 90 48 74 49 56C51 34 47 14 33 14Z', s)
        + `<path d="M23 66Q33 58 43 66C44 80 43 94 41 102Q33 109 25 102C23 94 22 80 23 66Z" fill="${mix(s.c, '#1d2a2f', 0.45)}"/>`
        + body('M17 52Q33 46 49 52L49 62Q33 56 17 62Z', s, s.l) + line('M29 54.5L37 54.5', s.k, 2.4)
        + line('M24 42C24 28 28 22 33 22C38 22 42 28 42 42', s.d, 1.3);
      return `<g transform="translate(-4 0)">${shoe}</g><g transform="translate(58 0)">${shoe}</g>`;
    },

    flats: s => {
      const shoe = body('M33 14C20 14 15 32 18 54C19 74 18 90 20 102C22 116 44 116 46 102C48 90 47 74 48 54C51 32 46 14 33 14Z', s)
        + `<path d="M23 46Q33 36 43 46C44 66 43 88 41 101Q33 108 25 101C23 88 22 66 23 46Z" fill="${mix(s.c, '#ffffff', 0.62)}" stroke="${s.d}" stroke-width="1.2"/>`
        + body('M33 38C27 31 21 34 23 39C25 43 30 42 33 38ZM33 38C39 31 45 34 43 39C41 43 36 42 33 38Z', s, s.l) + dot(33, 38, s.e, 1.8);
      return `<g transform="translate(-4 0)">${shoe}</g><g transform="translate(58 0)">${shoe}</g>`;
    },

    tote: s => line('M42 52C40 14 80 14 78 52', s.e, 5.4) + line('M42 52C40 14 80 14 78 52', s.l, 2.8)
      + body('M27 48L93 48L99 113Q60 119 21 113Z', s)
      + line('M27 55L93 55', s.d, 1.1) + line('M34 62Q33 88 29 110M86 62Q87 88 91 110', s.s, 2)
      + `<g fill="none" stroke="#6bb1ad" stroke-width="1.8" stroke-linecap="round"><path d="M60 103L60 82"/><path d="M60 96Q52 96 50 89Q58 88 60 96M60 92Q68 92 70 85Q62 84 60 92" fill="#6bb1ad" fill-opacity=".5"/></g>`
      + [0, 72, 144, 216, 288].map(a => `<ellipse cx="60" cy="71.5" rx="3.4" ry="5" fill="#e6748e" transform="rotate(${a} 60 77)"/>`).join('') + dot(60, 77, '#f6e3a8', 2.6),

    scarf: s => body('M33 24C44 12 76 12 87 24C93 32 88 42 78 46L42 46C32 42 27 32 33 24Z', s)
      + `<path d="M44 27Q60 18 76 27Q74 34 60 35Q46 34 44 27Z" fill="${mix(s.c, '#1d2a2f', 0.3)}"/>`
      + body('M44 44C36 64 34 86 28 108L52 113C55 90 58 66 60 47Z', s) + body('M58 47C64 66 68 84 70 102L94 95C86 76 80 58 78 44Z', s, s.l)
      + body('M43 40Q60 34 78 40L77 51Q60 57 44 51Z', s, s.s)
      + line('M40 66L56 69M37 80L54 83M66 66L81 61M69 80L86 75', s.d, 2.4)
      + line('M31 109L30 116M37 110L36 117M43 111L43 118M49 112L49 119M73 101L75 108M80 99L82 106M87 97L89 104', s.e, 1.6),

    hat: s => `<ellipse cx="60" cy="79" rx="53" ry="23" fill="${s.c}" stroke="${s.e}" stroke-width="1.6"/>`
      + `<ellipse cx="60" cy="77" rx="44" ry="17" fill="none" stroke="${s.d}" stroke-width="1.1"/>`
      + body('M31 75C30 34 44 26 60 26C76 26 90 34 89 75Q60 88 31 75Z', s, s.l)
      + `<path d="M31 63Q60 76 89 63L89 75Q60 88 31 75Z" fill="#e6748e"/>`
      + line('M35 50Q60 60 85 50M41 38Q60 46 79 38', s.d, 1.1)
      + line('M12 84Q60 112 108 84', s.d, 1.1)
  };

  const byCategory = {
    Tops: 'tee', Bottoms: 'trousers', Outerwear: 'cardigan',
    Dresses: 'sundress', Shoes: 'sneakers', Accessories: 'tote'
  };

  const inner = item =>
    (shapes[item.art] || shapes[byCategory[item.category]] || shapes.tee)(shades(Swatch.forItem(item)));

  return {
    names: Object.keys(shapes),
    draw: item => `<svg class="garment" viewBox="0 0 120 130" aria-hidden="true">${inner(item)}</svg>`,
    /* The same drawing as an image address, for use on a canvas. */
    toUrl: item => 'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="780" viewBox="0 0 120 130">${inner(item)}</svg>`)
  };
})();
