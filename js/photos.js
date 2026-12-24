'use strict';

/* =====================================================================
   Photos
   Photos are resized before saving so browser storage does not fill up.
   A plain background can be removed, so clothes sit nicely in an outfit.
   ===================================================================== */
const Photos = (() => {
  const MAX_SIDE = 900;

  const makeCanvas = (width, height) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
  };
  const context = canvas => canvas.getContext('2d', { willReadFrequently: true });

  const load = async source => {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => { throw new Error('This photo could not be read. Try another file.'); });
    return image;
  };

  const toCanvas = image => {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = makeCanvas(image.naturalWidth * scale, image.naturalHeight * scale);
    context(canvas).drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  };

  const encode = (canvas, hasAlpha) => {
    const webp = canvas.toDataURL('image/webp', 0.86);          // some browsers fall back to PNG here
    return webp.startsWith('data:image/webp') || hasAlpha ? webp : canvas.toDataURL('image/jpeg', 0.86);
  };

  /* True when the corners are already see-through, as in a PNG cut-out. */
  const hasClearCorners = canvas => {
    const { width: w, height: h } = canvas, ctx = context(canvas);
    return [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].filter(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] < 40).length >= 2;
  };

  /* Read a chosen file: { photo, isCutout } */
  const read = async file => {
    if (!/^image\/(jpeg|png|bmp|webp)$/.test(file.type)) throw new Error('Use a JPG, PNG, BMP, or WebP image.');
    if (file.size > 10 * 1024 * 1024) throw new Error('The photo must be 10 MB or smaller.');
    const url = URL.createObjectURL(file);
    try {
      const canvas = toCanvas(await load(url));
      const isCutout = hasClearCorners(canvas);
      return { photo: encode(canvas, file.type !== 'image/jpeg'), isCutout };
    } finally { URL.revokeObjectURL(url); }
  };

  /* Walk inward from the edges of the photo, through pixels that look like
     the background, and stop at the outline of the garment. */
  const findBackground = (pixels, w, h, includeShadows) => {
    const edge = [];
    for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);

    const median = channel => {
      const values = edge.map(i => pixels[i * 4 + channel]).sort((a, b) => a - b);
      return values[values.length >> 1];
    };
    const base = [median(0), median(1), median(2)];
    const fromBase = i => Math.hypot(pixels[i * 4] - base[0], pixels[i * 4 + 1] - base[1], pixels[i * 4 + 2] - base[2]);
    const between = (i, j) => Math.hypot(pixels[i * 4] - pixels[j * 4], pixels[i * 4 + 1] - pixels[j * 4 + 1], pixels[i * 4 + 2] - pixels[j * 4 + 2]);

    /* A shadow is the background color, only darker. */
    const baseLength = Math.hypot(...base) || 1;
    const isShadow = i => {
      const [r, g, b] = [pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]];
      const share = (r * base[0] + g * base[1] + b * base[2]) / (baseLength * baseLength);
      return share > 0.45 && share < 1.1 && Math.hypot(r - base[0] * share, g - base[1] * share, b - base[2] * share) < 11;
    };

    const isPlain = edge.filter(i => fromBase(i) < 60).length > edge.length * 0.75;
    if (!isPlain) return null;

    const background = new Uint8Array(w * h);
    const queue = edge.filter(i => fromBase(i) < 60);
    queue.forEach(i => { background[i] = 1; });
    while (queue.length) {
      const i = queue.pop(), x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= w * h || background[j]) continue;
        const distance = fromBase(j);
        // Very close to the background color, or a soft step such as a shadow.
        const step = between(i, j);
        if (distance < 22 || (distance < 72 && step < 7) || (includeShadows && step < 12 && isShadow(j))) { background[j] = 1; queue.push(j); }
      }
    }
    return background;
  };

  /* Drop dust and wrinkles: keep only pieces close in size to the largest. */
  const keepLargePieces = (background, w, h) => {
    const label = new Int32Array(w * h), sizes = [0];
    for (let start = 0; start < w * h; start++) {
      if (background[start] || label[start]) continue;
      const id = sizes.length, stack = [start];
      let size = 0;
      label[start] = id;
      while (stack.length) {
        const i = stack.pop(), x = i % w;
        size++;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
          if (j >= 0 && j < w * h && !background[j] && !label[j]) { label[j] = id; stack.push(j); }
      }
      sizes.push(size);
    }
    const largest = sizes.reduce((a, b) => Math.max(a, b), 0);
    return i => label[i] > 0 && sizes[label[i]] >= largest * 0.08;
  };

  const removeBackground = async photo => {
    const problem = message => Object.assign(new Error(message), { isExpected: true });
    const full = toCanvas(await load(photo));
    const scale = Math.min(1, 460 / Math.max(full.width, full.height));   // a smaller copy smooths out noise
    const small = makeCanvas(full.width * scale, full.height * scale);
    const { width: w, height: h } = small, ctx = context(small);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(full, 0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h);

    /* Which pixels belong to the garment, or null when that is not clear. */
    const findGarment = includeShadows => {
      const background = findBackground(image.data, w, h, includeShadows);
      if (!background) throw problem('The background is too busy to remove. Try a photo on a plain wall or sheet.');
      const keep = keepLargePieces(background, w, h);
      const solid = new Uint8Array(w * h);
      let count = 0, left = w, right = 0, top = h, bottom = 0;
      for (let i = 0; i < w * h; i++) {
        const x = i % w, y = (i / w) | 0;
        // Trim one pixel from the outline so no background halo is left.
        const isInside = keep(i) && x > 0 && x < w - 1 && y > 0 && y < h - 1 && keep(i - 1) && keep(i + 1) && keep(i - w) && keep(i + w);
        if (!isInside) continue;
        solid[i] = 1; count++;
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
      return count > w * h * 0.04 && count < w * h * 0.97 ? { solid, left, right, top, bottom } : null;
    };
    // Pale clothes can look like a shadow of a pale background, so try again without shadows.
    const garment = findGarment(true) || findGarment(false);
    if (!garment) throw problem('Lemora could not tell the clothes from the background. Try a background in a different color.');
    const { solid, left, right, top, bottom } = garment;

    // Average each outline pixel with its neighbors, so the edge is smooth instead of jagged.
    for (let i = 0; i < w * h; i++) {
      const x = i % w;
      if (x < 2 || x > w - 3 || i < w * 2 || i >= w * (h - 2)) { image.data[i * 4 + 3] = 0; continue; }
      let sum = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sum += solid[i + dy * w + dx];
      image.data[i * 4 + 3] = Math.max(0, Math.min(1, (sum / 25 - 0.3) / 0.45)) * 255;
    }
    ctx.putImageData(image, 0, 0);

    const fullCtx = context(full);
    fullCtx.globalCompositeOperation = 'destination-in';
    fullCtx.imageSmoothingQuality = 'high';
    fullCtx.drawImage(small, 0, 0, full.width, full.height);

    const pad = 4, cropX = Math.max(0, left - pad) / scale, cropY = Math.max(0, top - pad) / scale;
    const cropW = Math.min(full.width - cropX, (right - left + 1 + pad * 2) / scale);
    const cropH = Math.min(full.height - cropY, (bottom - top + 1 + pad * 2) / scale);
    const result = makeCanvas(cropW, cropH);
    context(result).drawImage(full, cropX, cropY, cropW, cropH, 0, 0, result.width, result.height);
    return encode(result, true);
  };

  /* Photos come from an upload, or from the assets folder for the sample closet. */
  const isSafe = value => typeof value === 'string' &&
    (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value) || /^assets\/[\w/-]+\.(jpe?g|png|webp)$/i.test(value));

  return { read, removeBackground, isSafe, load };
})();
