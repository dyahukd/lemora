'use strict';

/* =====================================================================
   Pages
   Each page has a render function that returns HTML. What happens on a
   click or while typing is in app.js, matched by the data-act, data-in
   and data-ch names.
   ===================================================================== */
const $ = (selector, root = document) => root.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const options = (values, selected) => values.map(value =>
  `<option${value === selected ? ' selected' : ''}>${esc(value)}</option>`).join('');
const picture = item => Photos.isSafe(item.photo)
  ? `<img src="${item.photo}" alt="">` : Art.draw(item);

const PAGES = {
  dashboard: 'Dashboard', closet: 'My Closet', studio: 'Outfit Studio', planner: 'Outfit Planner',
  suggestions: 'Style Suggestions', insights: 'Wardrobe Insights', settings: 'Settings'
};
const CHART_COLOR = Object.fromEntries(CATEGORIES.map((name, i) => [name, `var(--chart-${i + 1})`]));

const state = {
  page: 'dashboard',
  closet: { search: '', category: 'All' },
  studio: { search: '', category: 'All', id: null, name: '', occasion: 'Campus', items: {}, newSlots: [], error: '' },
  planner: { month: Dates.today().slice(0, 7), date: Dates.today(), outfitId: 0, activity: '', notes: '', error: '' },
  suggestions: { occasion: 'Casual', preference: 'All Tones', results: null },
  form: null
};

/* ---------- Dashboard ---------- */
const greeting = () => {
  const hour = new Date().getHours();
  return hour >= 5 && hour < 11 ? 'Good morning' : hour >= 11 && hour < 18 ? 'Good afternoon' : 'Good evening';
};
const statRow = stats => `<dl class="card stats">${stats.map(([label, value, note]) =>
  `<div><dt>${label}</dt><dd><b>${value}</b> ${note}</dd></div>`).join('')}</dl>`;

function renderDashboard() {
  const { total, categories } = InsightsService.summarize();
  const today = Dates.today();
  const plan = OutfitPlanService.forDate(today);
  const outfit = plan && Db.find('outfits', plan.outfitId);
  const recent = ClothingService.all().slice(0, 3);
  return `
    ${Db.meta.sample ? `
    <aside class="notice">
      <p>This closet is filled with sample clothes. Change anything you like, or clear it and add your own.</p>
      <div class="row">
        <button class="btn small" data-act="empty-closet">Start with an empty closet</button>
        <button class="btn small plain" data-act="keep-sample">Keep the samples</button>
      </div>
    </aside>` : ''}
    <section class="hero">
      <div class="hero-text">
        <h1 tabindex="-1">${greeting()}, ${esc(SITE.welcome)}</h1>
        <p>${esc(SITE.intro)}</p>
        <div class="hero-today">
          <h2>${outfit ? esc(outfit.name) : 'Nothing planned for today'}</h2>
          <p>${outfit ? `Today: ${esc(plan.activity)}` : 'Pick a saved outfit and your morning is sorted.'}</p>
          <div class="row wrap">
            <button class="btn paper" data-act="plan-day" data-date="${today}">${outfit ? 'Change the plan' : "Plan today's outfit"}</button>
            ${outfit ? `<button class="btn outline" data-act="save-image" data-id="${outfit.id}">Save as image</button>` : ''}
          </div>
        </div>
      </div>
      <div class="board">${outfit ? Flatlay.html(OutfitService.pieces(outfit)) : `<div class="board-empty">${total
        ? '<p>Your outfit for today will be laid out here.</p>'
        : '<p>Your closet is empty.</p><button class="btn" data-act="add-clothing">Add your first item</button>'}</div>`}</div>
    </section>
    <section class="card">
      <h2>Next 7 days</h2>
      <ol class="week">${Array.from({ length: 7 }, (_, i) => Dates.add(today, i)).map((date, i) => {
        const dayPlan = OutfitPlanService.forDate(date);
        const dayOutfit = dayPlan && Db.find('outfits', dayPlan.outfitId);
        return `<li><button data-act="plan-day" data-date="${date}"${dayPlan ? ' class="planned"' : ''}
          aria-label="${Dates.long(date)}: ${dayPlan ? `${esc(dayPlan.activity)}, ${esc(dayOutfit.name)}` : 'nothing planned, add an outfit'}">
          <span class="week-day">${i === 0 ? 'Today' : `${Dates.format(date, { weekday: 'short' })} ${Number(date.slice(8))}`}</span>
          <span class="week-look">${dayOutfit ? Flatlay.html(OutfitService.pieces(dayOutfit)) : '<i aria-hidden="true">+</i>'}</span>
          <span class="week-plan">${dayPlan ? esc(dayPlan.activity) : ''}</span></button></li>`;
      }).join('')}</ol>
    </section>
    ${statRow([
      ['Total garments', total, total === 1 ? 'item' : 'items'],
      ['Saved outfits', Db.all('outfits').length, 'outfits'],
      ['Outfit planner', OutfitPlanService.upcoming().length, 'planned'],
      ['Categories', categories.length, 'categories']])}
    <div class="split-2-1">
      <section class="card">
        <h2>Wardrobe category distribution</h2>
        <p class="muted">A quick overview of your clothing collection</p>
        ${total ? `<ul class="bars">${categories.map(({ name, count, percent }) => `
          <li class="bar-row"><span>${name}</span>
            <span class="bar-track"><i style="width:${percent}%"></i></span>
            <span class="bar-value">${plural(count, 'item')} (${Math.round(percent)}%)</span></li>`).join('')}</ul>`
          : '<p class="muted">No wardrobe data available yet.</p>'}
      </section>
      <section class="card">
        <h2>Recently added</h2>
        <p class="muted">Latest wardrobe additions</p>
        ${recent.length ? `<ul class="recent">${recent.map(item => `
          <li><div class="pic">${picture(item)}</div>
            <div><b class="clip">${esc(item.name)}</b><span class="muted">${esc(item.category)}</span>
            <span class="muted clip">${esc(item.colorName)}</span></div></li>`).join('')}</ul>`
          : '<p class="muted">No clothing items yet.</p>'}
      </section>
    </div>`;
}

/* ---------- My Closet ---------- */
function renderCloset() {
  const { search, category } = state.closet;
  return `
    <div class="page-head">
      <div><h1 tabindex="-1">My Closet</h1>
        <p class="lede">${plural(Db.all('clothing').length, 'piece')} in your personal collection</p></div>
    </div>
    <section class="card filters" aria-label="Explore your wardrobe">
      <label class="grow">Search
        <input type="search" id="closet-search" data-in="closet-search" value="${esc(search)}" placeholder="Name, brand, or color" autocomplete="off"></label>
      <label>Category
        <select data-ch="closet-category">${options(['All', ...CATEGORIES], category)}</select></label>
    </section>
    <div id="closet-grid">${closetGrid()}</div>`;
}
function closetGrid() {
  const { search, category } = state.closet;
  const items = ClothingService.search(search, category);
  if (!items.length) {
    const isEmpty = !Db.all('clothing').length;
    return `<div class="card empty">
      <p class="empty-title">${isEmpty ? 'Your wardrobe is waiting!' : 'Nothing matches your search'}</p>
      <p class="muted">${isEmpty ? 'Add a photo, a name, and a color to get started.' : 'Try another word or show every category.'}</p>
      ${isEmpty ? '<button class="btn" data-act="add-clothing">Add your first item</button>'
        : '<button class="btn soft" data-act="clear-filters">Show all clothes</button>'}</div>`;
  }
  return `<ul class="closet">${items.map(item => `
    <li class="garment-card">
      <div class="pic">${picture(item)}
        <button class="heart" data-act="favorite" data-id="${item.id}" data-k="fav-${item.id}" aria-pressed="${item.isFavorite}"
          aria-label="Favorite ${esc(item.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.6 2.8 12.3 2.8 8.9A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9.2 2.3c0 3.4-2.2 6.7-9.2 11.6Z"/></svg></button>
      </div>
      <div class="garment-info">
        <span class="category">${esc(item.category)}</span>
        <h3 class="clip" title="${esc(item.name)}">${esc(item.name)}</h3>
        <p class="muted clip">${esc([item.colorName, item.brand].filter(Boolean).join(', ') || 'No color added')}</p>
        <div class="row even">
          <button class="btn small" data-act="edit-clothing" data-id="${item.id}" aria-label="Edit ${esc(item.name)}">Edit</button>
          <button class="btn small soft" data-act="delete-clothing" data-id="${item.id}" aria-label="Delete ${esc(item.name)}">Delete</button>
        </div>
      </div>
    </li>`).join('')}</ul>`;
}

/* ---------- Outfit Studio ---------- */
const activeSlots = items => items.Dress
  ? ['Outerwear', 'Dress', 'Shoes', 'Accessories']
  : ['Outerwear', 'Top', 'Bottom', 'Shoes', 'Accessories'];

function renderStudio() {
  return `
    <div class="page-head">
      <div><h1 tabindex="-1">Outfit Studio</h1>
        <p class="lede">Mix and match pieces from your own wardrobe.</p></div>
      <button class="btn soft" data-act="new-outfit">+ New outfit</button>
    </div>
    <div class="studio">
      <section class="card drawer">
        <h2>Wardrobe drawer</h2>
        <p class="muted">Choose clothing to fill a slot</p>
        <label>Search clothes
          <input type="search" data-in="studio-search" value="${esc(state.studio.search)}" autocomplete="off"></label>
        <label>Category
          <select data-ch="studio-category">${options(['All', ...CATEGORIES], state.studio.category)}</select></label>
        <div id="drawer-list" data-scroll="drawer">${drawerList()}</div>
      </section>
      <section class="lookbook" id="lookbook" aria-label="Outfit lookbook">${lookbook()}</section>
      <section class="card config" id="config">${studioConfig()}</section>
    </div>`;
}
function drawerList() {
  const { search, category, items } = state.studio;
  const clothes = ClothingService.search(search, category);
  if (!Db.all('clothing').length)
    return `<div class="empty inset"><p>Your wardrobe is empty.</p><button class="btn small" data-act="add-clothing">Add clothing</button></div>`;
  if (!clothes.length) return '<p class="muted inset">Nothing matches. Try another word or category.</p>';
  const chosen = Object.values(items);
  return `<ul>${clothes.map(item => `
    <li><button class="drawer-item" data-act="pick" data-id="${item.id}" data-k="pick-${item.id}" aria-pressed="${chosen.includes(item.id)}">
      <span class="pic">${picture(item)}</span>
      <span class="drawer-text"><b class="clip">${esc(item.name)}</b><span class="muted">${esc(item.category)}</span></span>
    </button></li>`).join('')}</ul>`;
}
const studioPieces = () => OutfitService.pieces({ items: state.studio.items });
function lookbook() {
  const { items, newSlots } = state.studio;
  const count = Object.keys(items).length;
  return `
    <div class="board">${Flatlay.html(studioPieces(), {
      slots: activeSlots(items), newSlots,
      emptySlot: slot => `<button class="slot-empty" data-act="browse-slot" data-slot="${slot}">Choose ${slot === 'Shoes' ? 'shoes' : slot === 'Accessories' ? 'an accessory' : slot === 'Outerwear' ? 'outerwear' : `a ${slot.toLowerCase()}`}</button>`
    })}</div>
    <div class="board-actions">
      <button class="btn paper" data-act="surprise" data-k="surprise">Surprise me</button>
      <button class="btn outline" data-act="save-image" data-k="save-image" ${count ? '' : 'disabled'}>Save as image</button>
      <span>${plural(count, 'piece')} selected</span>
    </div>`;
}
function studioConfig() {
  const { id, name, occasion, items, error } = state.studio;
  const outfits = OutfitService.all();
  return `
    <form data-submit="save-outfit" novalidate>
      <h2>Outfit configuration</h2>
      <p class="muted">${id ? 'Editing saved outfit' : 'New outfit'}</p>
      <label>Outfit name
        <input data-in="outfit-name" value="${esc(name)}" maxlength="100" autocomplete="off"></label>
      <label>Occasion
        <select data-ch="outfit-occasion">${options(OCCASIONS, occasion)}</select></label>
      <ul class="chosen">${activeSlots(items).map(slot => {
        const item = items[slot] && Db.find('clothing', items[slot]);
        return `<li><span class="muted">${SLOT_LABEL[slot]}</span>${item
          ? `<b class="clip">${esc(item.name)}</b><button type="button" class="remove" data-act="remove-slot" data-slot="${slot}" aria-label="Remove ${esc(item.name)}">×</button>`
          : `<button type="button" class="link" data-act="browse-slot" data-slot="${slot}" aria-label="Choose ${SLOT_LABEL[slot].toLowerCase()}">Choose</button>`}</li>`;
      }).join('')}</ul>
      <p class="error" role="alert">${esc(error)}</p>
      <button class="btn wide" data-k="save-outfit">${id ? 'Save changes' : 'Save outfit'}</button>
    </form>
    <div>
      <h2>Saved outfits</h2>
      ${outfits.length ? `<ul class="saved">${outfits.map(outfit => `
        <li${outfit.id === id ? ' class="current"' : ''}>
          <div class="mini">${Flatlay.html(OutfitService.pieces(outfit))}</div>
          <div><b class="clip">${esc(outfit.name)}</b><span class="muted">${esc(outfit.occasion)}</span>
            <div class="row">
              <button class="btn small" data-act="open-outfit" data-id="${outfit.id}" aria-label="Edit ${esc(outfit.name)}">Edit</button>
              <button class="btn small soft" data-act="delete-outfit" data-id="${outfit.id}" aria-label="Delete ${esc(outfit.name)}">Delete</button>
            </div></div>
        </li>`).join('')}</ul>` : '<p class="muted">Outfits you save will appear here.</p>'}
    </div>`;
}

/* ---------- Outfit Planner ---------- */
function selectDate(date) {
  const plan = OutfitPlanService.forDate(date);
  Object.assign(state.planner, {
    date, month: date.slice(0, 7), outfitId: plan?.outfitId || 0,
    activity: plan?.activity || '', notes: plan?.notes || '', error: ''
  });
}
function renderPlanner() {
  return `
    <div class="page-head">
      <div><h1 tabindex="-1">Outfit Planner</h1>
        <p class="lede">Schedule your saved outfits for upcoming activities.</p></div>
      <button class="btn" data-act="go-today">Today</button>
    </div>
    <div class="planner">
      <div class="stack">
        <section class="card">${calendar()}</section>
        <section class="card">${upcomingList()}</section>
      </div>
      <section class="card">${planForm()}</section>
    </div>`;
}
function calendar() {
  const { month, date } = state.planner;
  const first = `${month}-01`;
  const start = Dates.add(first, -((Dates.parse(first).getDay() + 6) % 7));
  const today = Dates.today();
  const days = Array.from({ length: 42 }, (_, i) => Dates.add(start, i));
  while (days[days.length - 7].slice(0, 7) !== month) days.length -= 7;     // skip weeks outside this month
  return `
    <div class="month-head">
      <button class="btn soft square" data-act="month" data-step="-1" data-k="prev" aria-label="Previous month">‹</button>
      <h2 aria-live="polite">${Dates.format(first, { month: 'long', year: 'numeric' })}</h2>
      <button class="btn soft square" data-act="month" data-step="1" data-k="next" aria-label="Next month">›</button>
    </div>
    <div class="calendar">
      ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => `<span class="weekday" aria-hidden="true">${day}</span>`).join('')}
      ${days.map(day => {
        const plan = OutfitPlanService.forDate(day);
        const classes = ['day', day.slice(0, 7) !== month && 'outside', day === today && 'today', plan && 'planned'].filter(Boolean).join(' ');
        return `<button class="${classes}" data-act="pick-day" data-date="${day}" data-k="day-${day}" aria-pressed="${day === date}"
          aria-label="${Dates.long(day)}${day === today ? ', today' : ''}${plan ? `, ${esc(plan.activity)}` : ''}">
          <span class="day-number">${Number(day.slice(8))}</span>
          ${day === today ? '<span class="day-today">Today</span>' : ''}
          ${plan ? `<span class="day-look">${OutfitService.mainPieces(Db.find('outfits', plan.outfitId), 3).map(picture).join('')}</span>
            <span class="day-plan clip">${esc(plan.activity)}</span>` : ''}</button>`;
      }).join('')}
    </div>`;
}
function upcomingList() {
  const plans = OutfitPlanService.upcoming();
  return `
    <h2>Upcoming schedule</h2>
    ${plans.length ? `<ul class="upcoming">${plans.slice(0, 6).map(plan => `
      <li><button data-act="pick-day" data-date="${plan.date}" data-k="up-${plan.date}">
        <span class="when">${Dates.short(plan.date)}</span><b>${esc(plan.activity)}</b>
        <span class="muted">${esc(Db.find('outfits', plan.outfitId).name)}</span></button></li>`).join('')}</ul>
      ${plans.length > 6 ? `<p class="muted">And ${plans.length - 6} more later on.</p>` : ''}`
      : '<p class="muted">No upcoming outfits. Choose a day to make a plan.</p>'}`;
}
function planForm() {
  const { date, outfitId, activity, notes, error } = state.planner;
  const plan = OutfitPlanService.forDate(date);
  const outfit = plan && Db.find('outfits', plan.outfitId);
  const outfits = OutfitService.all();
  return `
    <h2>${Dates.long(date)}</h2>
    <div class="assigned">
      <p class="look-name">${outfit ? esc(outfit.name) : 'No outfit planned yet'}</p>
      <p class="muted">${outfit ? esc(plan.activity) : 'Choose a saved outfit to plan this day.'}</p>
      ${outfit ? `<div class="board small">${Flatlay.html(OutfitService.pieces(outfit))}</div>` : ''}
    </div>
    <form data-submit="save-plan" novalidate>
      <label>Outfit
        <select data-ch="plan-outfit" ${outfits.length ? '' : 'disabled'}>
          <option value="0">${outfits.length ? 'Choose an outfit' : 'No saved outfits'}</option>
          ${outfits.map(o => `<option value="${o.id}"${o.id === outfitId ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}
        </select></label>
      ${outfits.length ? '' : '<p class="muted">Create an outfit in <a href="#/studio">Outfit Studio</a> first.</p>'}
      <label>Activity
        <input data-in="plan-activity" value="${esc(activity)}" maxlength="100" autocomplete="off"></label>
      <label>Notes (optional)
        <textarea data-in="plan-notes" maxlength="300" rows="2">${esc(notes)}</textarea></label>
      <p class="error" role="alert">${esc(error)}</p>
      <button class="btn wide" data-k="save-plan">${plan ? 'Update schedule' : 'Save to calendar'}</button>
      ${plan ? '<button type="button" class="btn soft wide" data-act="remove-plan">Remove from calendar</button>' : ''}
    </form>`;
}

/* ---------- Style Suggestions ---------- */
function renderSuggestions() {
  const { occasion, preference, results } = state.suggestions;
  return `
    <div class="page-head">
      <div><h1 tabindex="-1">Find your perfect look</h1>
        <p class="lede">Rule-based outfit ideas, created from your own wardrobe.</p></div>
    </div>
    <form class="card filters" data-submit="generate">
      <label class="grow">Target occasion
        <select data-ch="suggest-occasion">${options(SUGGESTION_OCCASIONS, occasion)}</select></label>
      <label class="grow">Color preference
        <select data-ch="suggest-preference">${options(COLOR_PREFERENCES, preference)}</select></label>
      <button class="btn" data-k="generate">Generate suggestions</button>
    </form>
    ${results?.length ? `
      <div class="results-head"><h2>Curated from your closet</h2><span class="muted">${plural(results.length, 'look')} from ${plural(Db.all('clothing').length, 'piece')}</span></div>
      <ul class="looks">${results.map((look, index) => {
        const saved = OutfitService.isSaved(look.occasion, look.items);
        return `<li class="card look">
          <div class="board">${Flatlay.html(OutfitService.pieces(look))}</div>
          <h3>${esc(look.title)}</h3>
          <p class="muted">${esc(OutfitService.pieces(look).map(({ item }) => item.name).join(', '))}</p>
          <div class="why"><b>Why this look works</b><p>${esc(look.description)}</p></div>
          <button class="btn wide" data-act="save-look" data-index="${index}" data-k="look-${index}" ${saved ? 'disabled' : ''}>${saved ? 'Saved to Outfit Studio' : 'Save outfit'}</button>
        </li>`;
      }).join('')}</ul>` : `
      <div class="card empty">
        <p class="empty-title">${results ? 'Not enough clothes yet' : 'Your next look starts here'}</p>
        <p class="muted">${results ? 'Add at least one dress, or a top and a bottom, to generate an outfit.'
          : 'Choose an occasion and a palette, then generate ideas from My Closet.'}</p>
        ${results ? '<button class="btn" data-act="add-clothing">Add clothing</button>' : ''}</div>`}
    <section class="card">
      <h2>How Lemora creates suggestions</h2>
      <ol class="how">
        <li>Clothing categories form valid outfits: a dress, or a top with a bottom.</li>
        <li>Pieces tagged for your occasion score highest, then pieces in your color palette.</li>
        <li>Colors that sit well together add points. No AI is involved, and nothing leaves your browser.</li>
      </ol>
    </section>`;
}

/* ---------- Wardrobe Insights ---------- */
function donut(categories, total) {
  const point = (angle, radius) => {
    const radians = angle * Math.PI / 180;
    return `${(100 + radius * Math.cos(radians)).toFixed(2)} ${(100 + radius * Math.sin(radians)).toFixed(2)}`;
  };
  let angle = -90;
  return CATEGORIES.map(name => categories.find(c => c.name === name)).filter(Boolean).map(({ name, count, percent }) => {
    const sweep = Math.min(359.99, 360 * count / total), end = angle + sweep, large = sweep > 180 ? 1 : 0;
    const path = `M${point(angle, 89)}A89 89 0 ${large} 1 ${point(end, 89)}L${point(end, 57)}A57 57 0 ${large} 0 ${point(angle, 57)}Z`;
    angle = end;
    return `<path d="${path}" fill="${CHART_COLOR[name]}" data-slice="${esc(name)}" data-count="${plural(count, 'item')}" data-percent="${Math.round(percent)}%"/>`;
  }).join('');
}
function renderInsights() {
  const { total, categories, colors, favorites, outfits, unworn, ratio } = InsightsService.summarize();
  const largest = categories[0];
  const inOrder = CATEGORIES.map(name => categories.find(c => c.name === name)).filter(Boolean);
  return `
    <div class="page-head">
      <div><h1 tabindex="-1">Wardrobe Insights</h1>
        <p class="lede">A closer look at your wardrobe, based on your saved clothing and outfits.</p></div>
    </div>
    ${statRow([
      ['Total garments', total, 'in your closet'],
      ['Saved outfits', outfits, 'you created'],
      ['Favorite items', favorites, 'with a heart'],
      ['Categories', categories.length, 'in your closet']])}
    ${total ? `
    <div class="split-even">
      <section class="card">
        <h2>Clothing category distribution</h2>
        <p class="muted">How your items are divided across categories</p>
        <div class="donut">
          <svg viewBox="0 0 200 200" role="img" aria-label="${esc(categories.map(c => `${c.name} ${Math.round(c.percent)}%`).join(', '))}">${donut(categories, total)}</svg>
          <div class="donut-center" data-default-a="${total}" data-default-b="${total === 1 ? 'garment' : 'garments'}"><b>${total}</b><span>${total === 1 ? 'garment' : 'garments'}</span></div>
        </div>
        <ul class="legend">${inOrder.map(c => `<li data-slice="${c.name}" data-count="${plural(c.count, 'item')}" data-percent="${Math.round(c.percent)}%">
          <i style="background:${CHART_COLOR[c.name]}"></i><span>${c.name}</span><span class="muted">${plural(c.count, 'item')}, ${Math.round(c.percent)}%</span></li>`).join('')}</ul>
      </section>
      <section class="card">
        <h2>Color palette breakdown</h2>
        <p class="muted">Most common color labels from My Closet</p>
        <ul class="colors">${colors.slice(0, 6).map(c => `
          <li><i style="background:${Swatch.fromName(c.name)}"></i><b class="clip">${esc(c.name)}</b>
            <span class="muted">${plural(c.count, 'item')} (${Math.round(c.percent)}%)</span>
            <span class="bar-track outlined"><i style="width:${c.percent}%;background:${Swatch.fromName(c.name)}"></i></span></li>`).join('')}</ul>
        <p class="muted fine">${colors.length > 6 ? `Showing the top 6 of ${colors.length} colors. ` : ''}Swatches are approximate.</p>
      </section>
      <section class="card">
        <h2>Waiting for an outfit</h2>
        ${unworn.length ? `
        <p class="muted">${plural(unworn.length, 'piece')} not used in any saved outfit yet. Pick one to start a look with it.</p>
        <ul class="unworn">${unworn.slice(0, 8).map(item => `
          <li><button data-act="style-item" data-id="${item.id}"><span class="pic">${picture(item)}</span><span class="clip">${esc(item.name)}</span></button></li>`).join('')}</ul>
        ${unworn.length > 8 ? `<p class="muted fine">And ${unworn.length - 8} more in My Closet.</p>` : ''}`
        : '<p class="muted">Every piece is part of at least one outfit. Nicely done.</p>'}
      </section>
      <section class="card glance">
        <h2>Your wardrobe at a glance</h2>
        <dl>
          <div class="full"><dt>Largest category</dt><dd>${largest.name}</dd><dd class="muted">${largest.count} of ${total} items (${Math.round(largest.percent)}%)</dd></div>
          <div><dt>Most common color</dt><dd>${esc(colors[0].name)}</dd></div>
          <div><dt>Top-to-bottom ratio</dt><dd>${ratio}</dd></div>
        </dl>
        <p class="inset">${largest.name} make up ${Math.round(largest.percent)}% of the collection. This overview uses the details you saved in My Closet.</p>
      </section>
    </div>` : `
    <div class="card empty"><p class="empty-title">Your collection is waiting to be explored</p>
      <p class="muted">Add clothing to see category and color insights here.</p>
      <button class="btn" data-act="add-clothing">Add clothing</button></div>`}`;
}

/* ---------- Settings ---------- */
const storageSize = () => {
  const bytes = JSON.stringify([Db.all('clothing'), Db.all('outfits'), Db.all('plans')]).length;
  return bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
};
function renderSettings() {
  const dark = ThemeService.isDark;
  const theme = (value, name, note, detail) => `
    <button class="theme-card" data-act="theme" data-theme-value="${value}" data-k="theme-${value}" aria-pressed="${(value === 'dark') === dark}">
      <b>${name}</b><span class="muted">${note}</span>
      <span class="theme-preview ${value}" aria-hidden="true"><i></i><i></i></span>
      <span>${detail}</span></button>`;
  return `
    <h1 tabindex="-1">Settings and appearance</h1>
    <p class="lede">Personalize your Lemora workspace and look after your data.</p>
    <div class="settings">
      <section class="card">
        <h2>Theme</h2>
        <p class="muted">Choose a look for your personal digital wardrobe.</p>
        <div class="themes">
          ${theme('light', 'Pastel Atelier', 'Light', 'Soft, airy and editorial')}
          ${theme('dark', 'Charcoal Velvet', 'Dark', 'Calm, refined and low-glare')}
        </div>
        <div class="palette"><b>Your palette</b>
          <ul>${[['Veranda Blue', '#6bb1ad'], ['Sky Cloud', '#a7bcbd'], ['Lychee', '#edecdb'], ['Melon', '#e5a9a9'], ['Cupid Pink', '#e6748e']]
            .map(([name, hex]) => `<li><i style="background:${hex}"></i>${name}</li>`).join('')}</ul></div>
      </section>
      <div class="stack">
        <section class="card">
          <h2>Your data</h2>
          <p class="muted">${Db.isPersistent
            ? 'Your wardrobe is stored in this browser, on this device. Clearing the browser data also clears the closet, so download a backup now and then.'
            : 'This browser is blocking storage, so your changes last only until you close this tab. Download a backup to keep them.'}</p>
          <dl class="counts">
            <div><dd>${Db.all('clothing').length}</dd><dt>Clothing items</dt></div>
            <div><dd>${Db.all('outfits').length}</dd><dt>Saved outfits</dt></div>
            <div><dd>${storageSize()}</dd><dt>Storage used</dt></div>
          </dl>
          <div class="row wrap">
            <button class="btn" data-act="backup">Download backup</button>
            <button class="btn soft" data-act="restore">Restore backup</button>
          </div>
          <div class="row wrap links">
            <button class="link" data-act="load-sample">Load the sample closet</button>
            <button class="link" data-act="empty-closet">Empty the closet</button>
          </div>
          <input type="file" id="backup-file" data-ch="backup-file" accept="application/json,.json" hidden>
        </section>
        <section class="card">
          <h2>About Lemora</h2>
          <p class="tagline">${esc(SITE.tagline)}</p>
          <p>${esc(SITE.about)}</p>
          <p>${esc(SITE.credit)}</p>
        </section>
      </div>
    </div>`;
}

/* ---------- Clothing form ---------- */
function openClothingForm(id = null) {
  const item = id && Db.find('clothing', id);
  // plainPhoto keeps the photo as it was, so removing the background can be undone.
  state.form = item ? { ...item, id, plainPhoto: item.isCutout ? null : item.photo } : {
    id: null, name: '', category: 'Tops', brand: '', colorName: '', photo: null, plainPhoto: null, isCutout: false, occasionTags: [], isFavorite: false
  };
  $('#clothing-dialog').innerHTML = clothingForm();
  $('#clothing-dialog').showModal();
  if (!item) $('#clothing-dialog [name=name]').focus();
}
const formPreview = () => {
  const { photo, category, colorName, id } = state.form;
  const original = id && Db.find('clothing', id);
  return picture({
    photo, category,
    art: original && original.category === category ? original.art : null,
    colorHex: original && original.colorName === colorName.trim() ? original.colorHex : null, colorName
  });
};
function clothingForm() {
  const form = state.form;
  return `<form data-submit="save-clothing" novalidate>
    <h2>${form.id ? 'Edit clothing' : 'Add new clothing'}</h2>
    <div class="form-grid">
      <div class="photo-field">
        <div class="pic" id="form-preview">${formPreview()}</div>
        <button type="button" class="btn soft small" data-act="browse-photo">${form.photo ? 'Change photo' : 'Add a photo'}</button>
        <button type="button" class="link" data-act="remove-photo" ${form.photo ? '' : 'hidden'}>Remove photo</button>
        <label class="check" id="cutout-field" ${form.plainPhoto ? '' : 'hidden'}><input type="checkbox" data-ch="form-cutout"><span>Remove plain background</span></label>
        <p class="muted fine">JPG, PNG, or BMP, up to 10 MB. Without a photo, Lemora draws the item in its color.</p>
        <input type="file" id="photo-file" data-ch="photo-file" accept="image/jpeg,image/png,image/bmp,image/webp" hidden>
      </div>
      <div class="fields">
        <label>Item name<input name="name" data-in="form-field" value="${esc(form.name)}" maxlength="100" required autocomplete="off"></label>
        <div class="pair">
          <label>Category<select name="category" data-ch="form-field">${options(CATEGORIES, form.category)}</select></label>
          <label>Color<input name="colorName" data-in="form-field" value="${esc(form.colorName)}" maxlength="50" list="color-names" placeholder="Sage" autocomplete="off"></label>
        </div>
        <label>Brand (optional)<input name="brand" data-in="form-field" value="${esc(form.brand)}" maxlength="100" autocomplete="off"></label>
        <fieldset><legend>Good for</legend>
          <div class="chips">${SUGGESTION_OCCASIONS.map(o => `
            <label class="chip"><input type="checkbox" data-ch="form-tag" value="${o}" ${form.occasionTags.includes(o) ? 'checked' : ''}><span>${o}</span></label>`).join('')}</div>
          <p class="muted fine">Style Suggestions puts tagged pieces first.</p>
        </fieldset>
        <label class="check"><input type="checkbox" data-ch="form-favorite" ${form.isFavorite ? 'checked' : ''}><span>Mark as favorite</span></label>
      </div>
    </div>
    <p class="error" role="alert" id="form-error"></p>
    <div class="row end">
      <button type="button" class="btn soft" data-act="close-form">Cancel</button>
      <button class="btn">${form.id ? 'Save changes' : 'Save clothing'}</button>
    </div>
    <datalist id="color-names">${['White', 'Cream', 'Beige', 'Khaki', 'Brown', 'Black', 'Gray', 'Navy', 'Blue', 'Teal', 'Mint', 'Sage', 'Green', 'Lilac', 'Pink', 'Blush', 'Peach', 'Red', 'Burgundy', 'Orange', 'Yellow'].map(c => `<option value="${c}">`).join('')}</datalist>
  </form>`;
}
