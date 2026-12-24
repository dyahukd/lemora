'use strict';

/* =====================================================================
   Services
   Business rules ported from the C# classes of the same name.
   ===================================================================== */
const CATEGORIES = ['Tops', 'Bottoms', 'Outerwear', 'Dresses', 'Shoes', 'Accessories'];
const OCCASIONS = ['Campus', 'Casual', 'Formal', 'Hangout', 'Dinner', 'Other'];
const SUGGESTION_OCCASIONS = ['Casual', 'Campus', 'Formal', 'Hangout', 'Dinner'];
const COLOR_PREFERENCES = ['All Tones', 'Warm Neutrals', 'Soft Pastels', 'Classic Teal'];
const SLOT_CATEGORY = {
  Outerwear: 'Outerwear', Top: 'Tops', Bottom: 'Bottoms',
  Dress: 'Dresses', Shoes: 'Shoes', Accessories: 'Accessories'
};
const SLOT_LABEL = { ...Object.fromEntries(Object.keys(SLOT_CATEGORY).map(s => [s, s])), Accessories: 'Accessory' };
const slotOf = category => Object.keys(SLOT_CATEGORY).find(slot => SLOT_CATEGORY[slot] === category);
const quoteList = names => names.map(name => `“${name}”`).join(', ');

const ClothingService = {
  all: () => Db.all('clothing').sort((a, b) => b.createdAt - a.createdAt || b.id - a.id),

  search(text, category) {
    const query = text.trim().toLowerCase();
    return this.all().filter(item =>
      (category === 'All' || item.category === category) &&
      [item.name, item.colorName, item.brand].some(value => (value || '').toLowerCase().includes(query)));
  },

  outfitsUsing: id => Db.all('outfits').filter(outfit => Object.values(outfit.items).includes(id)),

  async save(id, fields) {
    const name = fields.name.trim();
    if (!name) throw new Error('Clothing name is required.');
    if (name.length > 100) throw new Error('Clothing name can have up to 100 characters.');
    if (!CATEGORIES.includes(fields.category)) throw new Error('Please choose a valid clothing category.');

    const original = id ? Db.find('clothing', id) : null;
    if (id && !original) throw new Error('Clothing item not found. Reload the page and try again.');
    if (original && original.category !== fields.category) {
      const outfits = this.outfitsUsing(id);
      if (outfits.length) throw new Error(
        `This item is worn in ${quoteList(outfits.map(o => o.name))}. Take it out of that outfit before changing its category.`);
    }

    const colorName = fields.colorName.trim();
    const keepsLook = original && original.colorName === colorName;
    await Db.put('clothing', {
      id: id || Db.nextId('clothing'),
      name, category: fields.category, brand: fields.brand.trim(), colorName,
      colorHex: keepsLook ? original.colorHex : null,
      art: original && original.category === fields.category ? original.art : null,
      photo: fields.photo || null,
      isCutout: Boolean(fields.photo && fields.isCutout),
      occasionTags: fields.occasionTags,
      isFavorite: fields.isFavorite,
      createdAt: original ? original.createdAt : Date.now()
    });
  },

  async toggleFavorite(id) {
    const item = Db.find('clothing', id);
    await Db.put('clothing', { ...item, isFavorite: !item.isFavorite });
  },

  /* TC-12: clothes that belong to an outfit are protected. */
  async remove(id) {
    const outfits = this.outfitsUsing(id);
    if (outfits.length) throw new Error(
      `This item is worn in ${quoteList(outfits.map(o => o.name))}. Take it out of that outfit before deleting it.`);
    await Db.remove('clothing', id);
  }
};

const OutfitService = {
  all: () => Db.all('outfits').sort((a, b) => b.createdAt - a.createdAt || b.id - a.id),

  validate(items) {
    if (items.Dress && (items.Top || items.Bottom))
      throw new Error('A dress cannot be combined with a separate top or bottom.');
    if (!items.Dress && (!items.Top || !items.Bottom))
      throw new Error('Select a top and bottom, or a dress, before saving.');
    const ids = Object.values(items);
    if (new Set(ids).size !== ids.length)
      throw new Error('The same clothing item cannot fill multiple slots.');
    for (const [slot, id] of Object.entries(items))
      if (!SLOT_CATEGORY[slot] || Db.find('clothing', id)?.category !== SLOT_CATEGORY[slot])
        throw new Error('An outfit item is missing or does not match its slot.');
  },

  async save(id, name, occasion, items) {
    name = name.trim();
    if (!name || name.length > 100) throw new Error('Outfit name is required (max. 100 characters).');
    if (!OCCASIONS.includes(occasion)) throw new Error('Choose an occasion.');
    this.validate(items);
    const original = id ? Db.find('outfits', id) : null;
    if (id && !original) throw new Error('The selected outfit no longer exists.');
    const record = {
      id: id || Db.nextId('outfits'), name, occasion,
      items: { ...items }, createdAt: original ? original.createdAt : Date.now()
    };
    await Db.put('outfits', record);
    return record.id;
  },

  async remove(id) {
    if (Db.all('plans').some(plan => plan.outfitId === id)) throw new Error(
      'This outfit is scheduled in Outfit Planner. Remove its plans before deleting it.');
    await Db.remove('outfits', id);
  },

  isSaved: (occasion, items) => Db.all('outfits').some(outfit =>
    outfit.occasion === occasion &&
    Object.keys(outfit.items).length === Object.keys(items).length &&
    Object.entries(outfit.items).every(([slot, id]) => items[slot] === id)),

  pieces: outfit => Object.keys(SLOT_CATEGORY)
    .filter(slot => outfit.items[slot])
    .map(slot => ({ slot, item: Db.find('clothing', outfit.items[slot]) })),

  /* The pieces that say most about a look, for small previews. */
  mainPieces: (outfit, count) => ['Dress', 'Top', 'Bottom', 'Outerwear', 'Shoes', 'Accessories']
    .filter(slot => outfit.items[slot]).slice(0, count)
    .map(slot => Db.find('clothing', outfit.items[slot]))
};

const OutfitPlanService = {
  forDate: date => Db.find('plans', date),
  upcoming: () => Db.all('plans').filter(plan => plan.date >= Dates.today())
    .sort((a, b) => a.date.localeCompare(b.date)),

  async save(date, outfitId, activity, notes) {
    activity = activity.trim();
    if (!Db.find('outfits', outfitId)) throw new Error('Select a saved outfit first.');
    if (!activity || activity.length > 100) throw new Error('Enter an activity name (max. 100 characters).');
    if (notes.length > 300) throw new Error('Notes must be 300 characters or less.');
    await Db.put('plans', { date, outfitId, activity, notes: notes.trim() });
  },
  remove: date => Db.remove('plans', date)
};

const StyleSuggestionService = (() => {
  const collator = new Intl.Collator('en');
  const has = (text, words) => words.some(word => text.includes(word));
  const preferenceWords = {
    'Warm Neutrals': ['beige', 'brown', 'cream', 'ivory', 'tan', 'khaki', 'camel', 'taupe', 'sand', 'mocha', 'oat', 'white'],
    'Soft Pastels': ['pink', 'blush', 'peach', 'pastel', 'lavender', 'lilac', 'mint', 'baby blue', 'sage', 'soft'],
    'Classic Teal': ['teal', 'turquoise', 'aqua', 'seafoam', 'veranda', 'mint', 'sage']
  };
  const families = [
    ['Neutral', ['white', 'black', 'gray', 'grey', 'beige', 'cream', 'ivory', 'taupe', 'khaki', 'tan', 'brown', 'camel', 'nude']],
    ['Soft', ['pink', 'blush', 'peach', 'lavender', 'lilac', 'pastel', 'mint', 'sage']],
    ['Cool', ['blue', 'navy', 'teal', 'aqua', 'green', 'turquoise', 'indigo']],
    ['Warm', ['red', 'orange', 'yellow', 'maroon', 'burgundy']]
  ];
  const color = item => (item.colorName || '').toLowerCase();
  const family = item => (families.find(([, words]) => has(color(item), words)) || ['Unknown'])[0];
  const hasOccasion = (item, occasion) => item.occasionTags.includes(occasion);
  const matches = (item, preference) => has(color(item), preferenceWords[preference] || []);

  const scoreItem = (item, occasion, preference) =>
    (hasOccasion(item, occasion) ? 12 : 0) +
    (matches(item, preference) ? 6 : 0) +
    (item.isFavorite ? 1 : 0);

  const scorePair = (first, second) => {
    const a = family(first), b = family(second);
    if (a === 'Unknown' || b === 'Unknown') return 0;
    if (a === 'Neutral' || b === 'Neutral' || a === b) return 2;
    return (a === 'Soft') !== (b === 'Soft') ? 1 : 0;       // soft pairs gently with warm or cool
  };

  const signature = look => Object.keys(look).sort().map(slot => `${slot}:${look[slot].id}`).join('|');

  const optional = (pool, occasion, preference, base, slot) => {
    const score = item => scoreItem(item, occasion, preference) +
      Object.values(base).reduce((sum, other) => sum + scorePair(item, other), 0);
    const ranked = pool.map(item => [item, score(item)])
      .sort((a, b) => b[1] - a[1] || a[0].id - b[0].id).slice(0, 2).map(([item]) => item);
    // A look may skip a layer or accessory; shoes are preferred when there are any.
    return slot !== 'Shoes' || !ranked.length ? [...ranked, null] : ranked;
  };

  const scoreLook = (look, occasion, preference) => {
    const items = Object.values(look);
    let score = items.length * 0.25;
    items.forEach((item, i) => {
      score += scoreItem(item, occasion, preference);
      for (let j = i + 1; j < items.length; j++) score += scorePair(item, items[j]);
    });
    return score;
  };

  const describe = (look, occasion, preference) => {
    const items = Object.values(look);
    const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const tagged = items.filter(item => hasOccasion(item, occasion)).length;
    const toned = items.filter(item => matches(item, preference)).length;
    return (tagged ? `${count(tagged, 'item', 'items')} tagged for ${occasion.toLowerCase()}. ` : 'Selected from your existing wardrobe. ') +
      (preference === 'All Tones'
        ? 'Balanced using clothing categories and color combinations.'
        : `${count(toned, 'item aligns', 'items align')} with your ${preference.toLowerCase()} palette.`);
  };

  const generate = (wardrobe, occasion, preference, maxResults = 3) => {
    const of = category => wardrobe.filter(item => item.category === category).sort((a, b) => a.id - b.id);
    const bases = [];
    for (const Top of of('Tops')) for (const Bottom of of('Bottoms'))
      if (bases.length < 700) bases.push({ Top, Bottom });
    of('Dresses').slice(0, 100).forEach(Dress => bases.push({ Dress }));

    const pools = { Shoes: of('Shoes'), Outerwear: of('Outerwear'), Accessories: of('Accessories') };
    const candidates = [];
    for (const base of bases) {
      const [shoes, layers, accessories] = Object.entries(pools)
        .map(([slot, pool]) => optional(pool, occasion, preference, base, slot));
      const baseKey = signature(base);
      for (const Shoes of shoes) for (const Outerwear of layers) for (const Accessories of accessories) {
        const look = { ...base, ...(Shoes && { Shoes }), ...(Outerwear && { Outerwear }), ...(Accessories && { Accessories }) };
        candidates.push({ look, baseKey, key: signature(look), score: scoreLook(look, occasion, preference) });
      }
    }
    candidates.sort((a, b) => b.score - a.score || collator.compare(a.key, b.key));

    // Show different main garments first, then fill up with variations.
    const picked = [], usedBases = new Set();
    for (const candidate of candidates) {
      if (picked.length >= maxResults) break;
      if (usedBases.has(candidate.baseKey)) continue;
      usedBases.add(candidate.baseKey);
      picked.push(candidate);
    }
    for (const candidate of candidates) {
      if (picked.length >= maxResults) break;
      if (!picked.includes(candidate)) picked.push(candidate);
    }

    return picked.map(({ look, score }, index) => ({
      title: `${occasion} Look ${String(index + 1).padStart(2, '0')}`,
      occasion, score,
      description: describe(look, occasion, preference),
      items: Object.fromEntries(Object.entries(look).map(([slot, item]) => [slot, item.id]))
    }));
  };
  return { generate };
})();

const InsightsService = {
  summarize() {
    const clothes = ClothingService.all();
    const total = clothes.length;
    const group = pick => {
      const groups = new Map();
      clothes.forEach(item => {
        const name = pick(item), key = name.toLowerCase();
        groups.set(key, { name: groups.get(key)?.name || name, count: (groups.get(key)?.count || 0) + 1 });
      });
      return [...groups.values()].map(g => ({ ...g, percent: 100 * g.count / total }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    };
    const categories = group(item => item.category);
    const colors = group(item => (item.colorName || '').trim() || 'Unspecified');
    const count = category => clothes.filter(item => item.category === category).length;
    return {
      total, categories, colors,
      favorites: clothes.filter(item => item.isFavorite).length,
      outfits: Db.all('outfits').length,
      unworn: clothes.filter(item => !ClothingService.outfitsUsing(item.id).length),
      ratio: count('Bottoms') ? `${(count('Tops') / count('Bottoms')).toFixed(1)} : 1` : 'No bottoms yet'
    };
  }
};

const ThemeService = {
  get isDark() { return document.documentElement.dataset.theme === 'dark'; },
  apply(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = dark ? '#19272b' : '#f8f7ee';
    try { localStorage.setItem('lemora-theme', dark ? 'dark' : 'light'); return true; } catch { return false; }
  }
};

const BackupService = {
  download() {
    const data = {
      app: 'lemora', version: 1, exportedAt: new Date().toISOString(),
      clothing: Db.all('clothing'), outfits: Db.all('outfits'), plans: Db.all('plans')
    };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    link.download = `lemora-backup-${Dates.today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  },

  /* Rebuild every record from known fields; anything malformed is left out. */
  parse(text) {
    let raw;
    try { raw = JSON.parse(text); } catch { /* handled below */ }
    if (raw?.app !== 'lemora' || ![raw.clothing, raw.outfits, raw.plans].every(Array.isArray))
      throw new Error('This file is not a Lemora backup.');
    const string = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';
    const isId = value => Number.isSafeInteger(value) && value > 0;
    const time = value => Number.isFinite(value) ? value : Date.now();

    const clothing = raw.clothing
      .filter(item => isId(item?.id) && string(item.name, 100).trim() && CATEGORIES.includes(item.category))
      .map(item => ({
        id: item.id, name: string(item.name, 100).trim(), category: item.category,
        brand: string(item.brand, 100), colorName: string(item.colorName, 50),
        colorHex: /^#[0-9a-f]{6}$/i.test(item.colorHex) ? item.colorHex : null,
        art: Art.names.includes(item.art) ? item.art : null,
        photo: Photos.isSafe(item.photo) ? item.photo : null, isCutout: item.isCutout === true,
        occasionTags: Array.isArray(item.occasionTags) ? OCCASIONS.filter(o => item.occasionTags.includes(o)) : [],
        isFavorite: item.isFavorite === true, createdAt: time(item.createdAt)
      }));
    const categoryOf = new Map(clothing.map(item => [item.id, item.category]));

    const outfits = raw.outfits
      .filter(outfit => isId(outfit?.id) && string(outfit.name, 100).trim() && OCCASIONS.includes(outfit.occasion) && outfit.items)
      .map(outfit => ({
        id: outfit.id, name: string(outfit.name, 100).trim(), occasion: outfit.occasion, createdAt: time(outfit.createdAt),
        items: Object.fromEntries(Object.keys(SLOT_CATEGORY)
          .filter(slot => categoryOf.get(outfit.items[slot]) === SLOT_CATEGORY[slot])
          .map(slot => [slot, outfit.items[slot]]))
      }))
      .filter(({ items }) => items.Dress ? !items.Top && !items.Bottom : items.Top && items.Bottom);
    const outfitIds = new Set(outfits.map(outfit => outfit.id));

    const plans = raw.plans
      .filter(plan => Dates.isValid(plan?.date) && outfitIds.has(plan.outfitId) && string(plan.activity, 100).trim())
      .map(plan => ({ date: plan.date, outfitId: plan.outfitId, activity: string(plan.activity, 100).trim(), notes: string(plan.notes, 300) }));
    return { clothing, outfits, plans };
  }
};
