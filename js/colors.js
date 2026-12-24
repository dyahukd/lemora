'use strict';

/* Approximate a color name with a hex value (WardrobeInsightsViewModel.ColorBrush). */
const Swatch = (() => {
  const rules = [
    [['white', 'ivory'], '#f6f4e9'], [['cream', 'beige'], '#ddd1b5'],
    [['black', 'charcoal'], '#343a40'], [['gray', 'grey', 'silver'], '#a7bcbd'],
    [['brown', 'camel', 'tan', 'mocha'], '#a47b5b'], [['pink', 'rose', 'blush'], '#e6748e'],
    [['red', 'burgundy', 'maroon'], '#b65b61'], [['teal', 'turquoise', 'aqua'], '#6bb1ad'],
    [['blue', 'navy', 'denim'], '#557d97'], [['green', 'olive', 'sage', 'mint'], '#819c80'],
    [['yellow', 'gold'], '#d8b86a'], [['purple', 'lavender', 'lilac'], '#ad94ba'],
    [['orange', 'coral', 'peach'], '#da9270'], [['khaki', 'taupe', 'sand'], '#c4af95']
  ];
  const fromName = name => {
    const key = (name || '').trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(key)) return key;
    const hit = rules.find(([words]) => words.some(word => key.includes(word)));
    return hit ? hit[1] : '#a7bcbd';
  };
  const forItem = item => /^#[0-9a-f]{6}$/i.test(item.colorHex || '') ? item.colorHex : fromName(item.colorName);
  return { fromName, forItem };
})();
