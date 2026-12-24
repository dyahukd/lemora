'use strict';

/* =====================================================================
   Flat lay
   Arranges an outfit the way you would lay it out on a bed. Positions are
   in percent of the board width: x, y, width, and a small tilt in degrees.
   ===================================================================== */
const Flatlay = (() => {
  const BOARD_HEIGHT = 104;            // board height for a width of 100
  const layouts = {
    layered: {
      Outerwear: [2, 3, 47, -4], Top: [50, 2, 45, 3], Bottom: [50, 50, 46, 2],
      Shoes: [21, 70, 30, -3], Accessories: [2, 54, 25, -5]
    },
    simple: {
      Top: [25, 1, 47, -2], Bottom: [27, 49, 49, 1],
      Shoes: [70, 68, 28, 5], Accessories: [2, 40, 28, -6]
    },
    layeredDress: {
      Outerwear: [1, 3, 47, -5], Dress: [42, 4, 58, 3],
      Shoes: [54, 69, 31, 2], Accessories: [10, 61, 34, -4]
    },
    dress: {
      Dress: [27, 1, 66, 2], Shoes: [60, 70, 31, 4], Accessories: [3, 60, 34, -6]
    }
  };
  const layoutFor = slots => slots.includes('Dress')
    ? (slots.includes('Outerwear') ? layouts.layeredDress : layouts.dress)
    : (slots.includes('Outerwear') ? layouts.layered : layouts.simple);

  const frame = ([x, y, width, tilt]) =>
    `left:${x}%;top:${(100 * y / BOARD_HEIGHT).toFixed(2)}%;width:${width}%;transform:rotate(${tilt}deg)`;

  /* pieces: [{ slot, item }]. Empty slots are drawn when emptySlot is given. */
  const html = (pieces, { emptySlot, newSlots = [], slots = pieces.map(p => p.slot) } = {}) => {
    const layout = layoutFor(slots);
    return `<div class="flatlay">${slots.map(slot => {
      const piece = pieces.find(p => p.slot === slot);
      if (!piece) return `<div class="piece" style="${frame(layout[slot])}">${emptySlot(slot)}</div>`;
      const kind = !piece.item.photo ? '' : piece.item.isCutout ? ' cutout' : ' print';
      const order = newSlots.indexOf(slot);
      return `<div class="piece${kind}${order >= 0 ? ' is-new' : ''}" style="${frame(layout[slot])}${order >= 0 ? `;--delay:${order * 60}ms` : ''}">${picture(piece.item)}</div>`;
    }).join('')}</div>`;
  };

  /* ---------- Save an outfit as a picture, 1080 x 1350 ---------- */
  const gingham = ctx => {
    ctx.fillStyle = '#fbf8ee';
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = 'rgba(229,169,169,.17)';
    for (let i = 0; i < 1350; i += 90) {
      if (i < 1080) ctx.fillRect(i, 0, 45, 1350);
      ctx.fillRect(0, i, 1080, 45);
    }
  };

  const drawPiece = async (ctx, item, [x, y, width, tilt], left, top, unit) => {
    const image = await Photos.load(item.photo || Art.toUrl(item));
    const boxW = width * unit, boxH = boxW * 130 / 120;
    const isPrint = item.photo && !item.isCutout;
    const margin = isPrint ? 20 : item.photo ? 46 : 0;          // room for the white border, or around a cut-out
    const ratio = Math.min((boxW - margin) / image.naturalWidth, (boxH - margin) / image.naturalHeight);
    const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio;
    ctx.save();
    ctx.translate(left + x * unit + boxW / 2, top + y * unit + boxH / 2);
    ctx.rotate(tilt * Math.PI / 180);
    ctx.shadowColor = 'rgba(36,50,56,.26)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
    if (isPrint) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20);
      ctx.shadowColor = 'transparent';
    }
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
  };

  const saveAsImage = async (name, occasion, pieces) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    await document.fonts.load('700 60px Gelasio').catch(() => {});
    gingham(ctx);

    const layout = layoutFor(pieces.map(p => p.slot)), unit = 9.2;
    for (const { slot, item } of pieces) await drawPiece(ctx, item, layout[slot], (1080 - 100 * unit) / 2, 64, unit);

    ctx.fillStyle = '#6bb1ad';
    ctx.fillRect(0, 1130, 1080, 220);
    ctx.fillStyle = '#243238';
    ctx.textBaseline = 'alphabetic';
    let size = 62;
    do { ctx.font = `700 ${size}px Georgia, Gelasio, serif`; size -= 2; } while (ctx.measureText(name).width > 760 && size > 30);
    let title = name;
    while (ctx.measureText(title).width > 760) title = title.slice(0, -2).trimEnd() + '…';
    ctx.fillText(title, 70, 1240);
    ctx.font = '600 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(occasion, 70, 1290);
    ctx.textAlign = 'right';
    ctx.font = '700 40px Georgia, Gelasio, serif';
    ctx.fillText('Lemora', 1010, 1288);

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `lemora-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'outfit'}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };

  return { html, saveAsImage };
})();
