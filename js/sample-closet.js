'use strict';

/* =====================================================================
   SAMPLE CLOSET
   What a first-time visitor sees. Change these lists to show your own
   clothes and outfits.

   Clothes: name, category, color name, color code, drawing, good for.
     category  Tops, Bottoms, Outerwear, Dresses, Shoes, Accessories
     drawing   tee, stripedTee, shirt, blouse, cardigan, blazer, trousers,
               jeans, skirt, pleatedSkirt, wrapDress, sundress, sneakers,
               loafers, flats, tote, scarf, hat
     good for  Campus, Casual, Formal, Hangout, Dinner
   Add  favorite: true  to give a piece a heart.
   Add  photo: 'assets/photos/shirt.jpg'  to use a photo instead of the
   drawing, and  cutout: true  when that photo has a transparent background.
   The last piece in the list shows up first in My Closet.
   ===================================================================== */
const SAMPLE_CLOTHES = [
  { name: 'Woven Sun Hat',      category: 'Accessories', color: 'Khaki',      code: '#d3bd8c', drawing: 'hat',          goodFor: ['Hangout', 'Casual'] },
  { name: 'Peach Knit Scarf',   category: 'Accessories', color: 'Peach',      code: '#e5a98f', drawing: 'scarf',        goodFor: ['Dinner', 'Hangout'] },
  { name: 'Flower Canvas Tote', category: 'Accessories', color: 'Cream',      code: '#f0e8d3', drawing: 'tote',         goodFor: ['Campus', 'Casual', 'Hangout'] },
  { name: 'Bow Ballet Flats',   category: 'Shoes',       color: 'Pink',       code: '#e58ba0', drawing: 'flats',        goodFor: ['Dinner', 'Hangout'] },
  { name: 'Brown Loafers',      category: 'Shoes',       color: 'Brown',      code: '#84583c', drawing: 'loafers',      goodFor: ['Formal', 'Campus'] },
  { name: 'White Sneakers',     category: 'Shoes',       color: 'White',      code: '#f6f4ec', drawing: 'sneakers',     goodFor: ['Campus', 'Casual', 'Hangout'], favorite: true },
  { name: 'Charcoal Blazer',    category: 'Outerwear',   color: 'Charcoal',   code: '#444c53', drawing: 'blazer',       goodFor: ['Formal', 'Dinner'] },
  { name: 'Lilac Sundress',     category: 'Dresses',     color: 'Lilac',      code: '#bfa8d1', drawing: 'sundress',     goodFor: ['Hangout', 'Casual'] },
  { name: 'Button Mini Skirt',  category: 'Bottoms',     color: 'Brown',      code: '#94694c', drawing: 'skirt',        goodFor: ['Hangout', 'Casual'] },
  { name: 'Pleated Midi Skirt', category: 'Bottoms',     color: 'Black',      code: '#343a40', drawing: 'pleatedSkirt', goodFor: ['Formal', 'Dinner'] },
  { name: 'Wide Leg Trousers',  category: 'Bottoms',     color: 'Taupe',      code: '#b5a38d', drawing: 'trousers',     goodFor: ['Formal', 'Campus'] },
  { name: 'Everyday Jeans',     category: 'Bottoms',     color: 'Denim Blue', code: '#5f86a3', drawing: 'jeans',        goodFor: ['Campus', 'Casual', 'Hangout'], favorite: true },
  { name: 'Bow Blouse',         category: 'Tops',        color: 'Blush Pink', code: '#eeb9c4', drawing: 'blouse',       goodFor: ['Dinner', 'Hangout'] },
  { name: 'Sage Basic Tee',     category: 'Tops',        color: 'Sage',       code: '#a9bd9f', drawing: 'tee',          goodFor: ['Casual', 'Campus'] },
  { name: 'Navy Stripe Tee',    category: 'Tops',        color: 'Navy',       code: '#4a6687', drawing: 'stripedTee',   goodFor: ['Casual', 'Hangout', 'Campus'] },
  { name: 'Teal Wrap Dress',    category: 'Dresses',     color: 'Teal',       code: '#4f9d98', drawing: 'wrapDress',    goodFor: ['Dinner', 'Formal'], favorite: true },
  { name: 'Beige Cardigan',     category: 'Outerwear',   color: 'Beige',      code: '#d9c7a3', drawing: 'cardigan',     goodFor: ['Campus', 'Casual', 'Hangout'] },
  { name: 'Cream Linen Shirt',  category: 'Tops',        color: 'Cream',      code: '#efe6cf', drawing: 'shirt',        goodFor: ['Campus', 'Formal'], favorite: true }
];

/* Use the exact names from the list above. A dress goes alone, without a top or bottom. */
const SAMPLE_OUTFITS = [
  { name: 'Easy Campus Look', occasion: 'Campus',  wear: ['Navy Stripe Tee', 'Everyday Jeans', 'Beige Cardigan', 'White Sneakers', 'Flower Canvas Tote'] },
  { name: 'Weekend Coffee',   occasion: 'Hangout', wear: ['Lilac Sundress', 'Bow Ballet Flats', 'Woven Sun Hat'] },
  { name: 'Presentation Day', occasion: 'Formal',  wear: ['Cream Linen Shirt', 'Wide Leg Trousers', 'Charcoal Blazer', 'Brown Loafers'] }
];

/* inDays: 0 is the day of the visit, 1 is the day after, and so on. */
const SAMPLE_PLANS = [
  { inDays: 0, outfit: 'Easy Campus Look', activity: 'Study group at the library' },
  { inDays: 2, outfit: 'Weekend Coffee',   activity: 'Coffee with friends' },
  { inDays: 5, outfit: 'Presentation Day', activity: 'Project presentation', notes: 'Bring the laptop charger.' }
];

/* ---------- Turns the lists above into records. No need to edit below. ---------- */
const makeSampleCloset = () => {
  const now = Date.now(), today = Dates.today();
  const clothing = SAMPLE_CLOTHES.map((piece, i) => ({
    id: i + 1, name: piece.name, category: piece.category, brand: piece.brand || '',
    colorName: piece.color, colorHex: piece.code || null, art: piece.drawing || null,
    photo: piece.photo || null, isCutout: Boolean(piece.cutout),
    occasionTags: piece.goodFor || [], isFavorite: Boolean(piece.favorite),
    createdAt: now - (SAMPLE_CLOTHES.length - i) * 36e5
  }));
  const pieceNamed = name => clothing.find(item => item.name === name);
  const outfits = SAMPLE_OUTFITS.map((outfit, i) => ({
    id: i + 1, name: outfit.name, occasion: outfit.occasion, createdAt: now - (SAMPLE_OUTFITS.length - i) * 1e6,
    items: Object.fromEntries(outfit.wear.map(pieceNamed).filter(Boolean).map(item => [slotOf(item.category), item.id]))
  }));
  const plans = SAMPLE_PLANS
    .map(plan => ({ ...plan, id: outfits.find(outfit => outfit.name === plan.outfit)?.id }))
    .filter(plan => plan.id)
    .map(plan => ({ date: Dates.add(today, plan.inDays), outfitId: plan.id, activity: plan.activity, notes: plan.notes || '' }));
  return { clothing, outfits, plans };
};
