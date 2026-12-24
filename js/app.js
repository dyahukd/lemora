'use strict';

/* =====================================================================
   App
   Rendering helpers, and the handlers for clicks, typing, and forms.
   ===================================================================== */
/* ---------- Feedback ---------- */
let toastTimer;
function toast(message, isError = false) {
  const box = $('#toast');
  box.textContent = message;
  box.className = `show${isError ? ' bad' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.className = ''; }, isError ? 8000 : 3500);
}
function confirmDialog(title, text, actionLabel) {
  const dialog = $('#confirm-dialog');
  dialog.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p>
    <div class="row end"><button class="btn soft" value="no" autofocus>Cancel</button><button class="btn danger" value="yes">${esc(actionLabel)}</button></div></form>`;
  dialog.returnValue = 'no';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }));
}

/* ---------- Rendering ---------- */
const RENDER = {
  dashboard: renderDashboard, closet: renderCloset, studio: renderStudio, planner: renderPlanner,
  suggestions: renderSuggestions, insights: renderInsights, settings: renderSettings
};
/* Replace HTML while keeping keyboard focus and list scroll where they were. */
function swap(element, html) {
  const focusKey = element.contains(document.activeElement) && document.activeElement.dataset.k;
  const scrolls = [...element.querySelectorAll('[data-scroll]')].map(el => [el.dataset.scroll, el.scrollTop, el.scrollLeft]);
  element.innerHTML = html;
  scrolls.forEach(([key, top, left]) => { const el = $(`[data-scroll="${key}"]`, element); if (el) { el.scrollTop = top; el.scrollLeft = left; } });
  if (focusKey) $(`[data-k="${focusKey}"]`, element)?.focus({ preventScroll: true });
}
const render = () => swap($('#view'), RENDER[state.page]());
const renderStudioPanels = () => { swap($('#lookbook'), lookbook()); swap($('#config'), studioConfig()); state.studio.newSlots = []; };

function openPage(page, moveFocus) {
  state.page = page;
  document.title = `${PAGES[page]} | Lemora`;
  document.querySelectorAll('#nav a').forEach(link => {
    link.getAttribute('href') === `#/${page}` ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
  });
  toggleMenu(false);
  if (page === 'planner') selectDate(state.planner.date);
  if (page === 'studio') dropMissingItems();
  $('#view').innerHTML = '';
  render();
  state.studio.newSlots = [];
  window.scrollTo(0, 0);
  if (moveFocus) $('#view h1').focus({ preventScroll: true });
}
const go = page => { if (state.page === page) openPage(page, true); else location.hash = `#/${page}`; };
const pageFromHash = () => { const page = location.hash.replace('#/', ''); return PAGES[page] ? page : 'dashboard'; };
function toggleMenu(open) {
  document.body.classList.toggle('menu-open', open);
  $('#menu-button').setAttribute('aria-expanded', open);
}

function dropMissingItems() {
  const { items } = state.studio;
  Object.keys(items).forEach(slot => { if (Db.find('clothing', items[slot])?.category !== SLOT_CATEGORY[slot]) delete items[slot]; });
  if (state.studio.id && !Db.find('outfits', state.studio.id)) state.studio.id = null;
}
function resetStudio() {
  Object.assign(state.studio, { id: null, name: '', occasion: 'Campus', items: {}, newSlots: [], error: '' });
}
function resetEditors() {
  resetStudio();
  state.suggestions.results = null;
  Object.assign(state.closet, { search: '', category: 'All' });
  $('#header-search').value = '';
  selectDate(Dates.today());
}
const setClosetSearch = text => {
  state.closet.search = text;
  if ($('#header-search').value !== text) $('#header-search').value = text;
  const input = $('#closet-search');
  if (input) { if (input.value !== text) input.value = text; swap($('#closet-grid'), closetGrid()); }
};

/* ---------- Click handlers ---------- */
const idOf = element => Number(element.dataset.id);
const onClick = {
  'menu': () => toggleMenu(!document.body.classList.contains('menu-open')),
  'close-menu': () => toggleMenu(false),
  'add-clothing': () => openClothingForm(),
  'create-outfit': () => { resetStudio(); go('studio'); },
  'keep-sample': async () => { await Db.setMeta('sample', false); render(); },

  'edit-clothing': el => openClothingForm(idOf(el)),
  'delete-clothing': async el => {
    const item = Db.find('clothing', idOf(el));
    if (ClothingService.outfitsUsing(item.id).length) return ClothingService.remove(item.id);   // explains why it is protected
    if (!await confirmDialog('Delete clothing', `Delete “${item.name}”? This cannot be undone.`, 'Delete')) return;
    await ClothingService.remove(item.id);
    state.suggestions.results = null;
    render();
    toast('Clothing deleted.');
  },
  'favorite': async el => { await ClothingService.toggleFavorite(idOf(el)); swap($('#closet-grid'), closetGrid()); },
  'clear-filters': () => { state.closet.category = 'All'; state.closet.search = ''; $('#header-search').value = ''; render(); },
  'close-form': () => $('#clothing-dialog').close(),
  'browse-photo': () => $('#photo-file').click(),
  'remove-photo': () => { Object.assign(state.form, { photo: null, plainPhoto: null, isCutout: false }); refreshPhotoField(); },

  'pick': el => {
    const item = Db.find('clothing', idOf(el)), slot = slotOf(item.category), { items } = state.studio;
    if (slot === 'Dress') { delete items.Top; delete items.Bottom; }
    if (slot === 'Top' || slot === 'Bottom') delete items.Dress;
    items[slot] = item.id;
    Object.assign(state.studio, { newSlots: [slot], error: '' });
    markPicked(); renderStudioPanels();
  },
  'surprise': () => {
    const { occasion, items } = state.studio;
    const isCurrent = look => JSON.stringify(Object.entries(look.items).sort()) === JSON.stringify(Object.entries(items).sort());
    const looks = StyleSuggestionService.generate(ClothingService.all(), occasion, 'All Tones', 12);
    const others = looks.filter(look => !isCurrent(look));
    if (!looks.length) throw new Error('Add at least one dress, or a top and a bottom, to get a surprise outfit.');
    if (!others.length) throw new Error('This is the only outfit your closet can make for now. Add a few more clothes.');
    const look = others[Math.floor(Math.random() * others.length)];
    Object.assign(state.studio, { items: { ...look.items }, newSlots: Object.keys(look.items), error: '' });
    markPicked(); renderStudioPanels();
  },
  'style-item': el => {
    const item = Db.find('clothing', idOf(el)), slot = slotOf(item.category);
    resetStudio();
    Object.assign(state.studio, { items: { [slot]: item.id }, newSlots: [slot], category: 'All', search: '' });
    go('studio');
  },
  'save-image': async el => {
    const outfit = el.dataset.id ? Db.find('outfits', idOf(el))
      : { name: state.studio.name.trim() || 'My outfit', occasion: state.studio.occasion, items: state.studio.items };
    try { await Flatlay.saveAsImage(outfit.name, outfit.occasion, OutfitService.pieces(outfit)); }
    catch { throw new Error('The picture could not be saved in this browser. Try another browser.'); }
    toast('Outfit saved as an image.');
  },
  'remove-slot': el => { delete state.studio.items[el.dataset.slot]; markPicked(); renderStudioPanels(); },
  'browse-slot': el => {
    state.studio.category = SLOT_CATEGORY[el.dataset.slot];
    state.studio.search = '';
    render();
    $('.drawer').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    $('.drawer-item')?.focus({ preventScroll: true });
  },
  'new-outfit': () => { resetStudio(); render(); },
  'open-outfit': el => {
    const outfit = Db.find('outfits', idOf(el));
    Object.assign(state.studio, { id: outfit.id, name: outfit.name, occasion: outfit.occasion, items: { ...outfit.items }, error: '' });
    render();
    $('#lookbook').scrollIntoView({ block: 'nearest' });
  },
  'delete-outfit': async el => {
    const outfit = Db.find('outfits', idOf(el));
    if (Db.all('plans').some(plan => plan.outfitId === outfit.id)) return OutfitService.remove(outfit.id);
    if (!await confirmDialog('Delete outfit', `Delete “${outfit.name}”? This cannot be undone.`, 'Delete')) return;
    await OutfitService.remove(outfit.id);
    if (state.studio.id === outfit.id) resetStudio();
    render();
    toast('Outfit deleted.');
  },

  'plan-day': el => { selectDate(el.dataset.date); go('planner'); },
  'go-today': () => { selectDate(Dates.today()); render(); },
  'month': el => {
    const [year, month] = state.planner.month.split('-').map(Number);
    selectDate(Dates.key(new Date(year, month - 1 + Number(el.dataset.step), 1)));
    render();
  },
  'pick-day': el => { selectDate(el.dataset.date); render(); },
  'remove-plan': async () => {
    const { date } = state.planner;
    if (!await confirmDialog('Remove schedule', `Remove the outfit scheduled for ${Dates.long(date)}?`, 'Remove')) return;
    await OutfitPlanService.remove(date);
    selectDate(date);
    render();
    toast('Schedule removed.');
  },

  'save-look': async el => {
    const look = state.suggestions.results[Number(el.dataset.index)];
    await OutfitService.save(null, look.title, look.occasion, look.items);
    render();
    toast(`“${look.title}” saved to Outfit Studio.`);
  },

  'theme': el => {
    const saved = ThemeService.apply(el.dataset.themeValue === 'dark');
    render();
    if (!saved) toast('Theme changed for this visit. This browser is blocking storage, so it will not be remembered.', true);
  },
  'backup': () => { BackupService.download(); toast('Backup downloaded.'); },
  'restore': () => $('#backup-file').click(),
  'load-sample': async () => {
    if (Db.all('clothing').length && !await confirmDialog('Load the sample closet',
      'This replaces all clothes, outfits, and plans in this browser. Download a backup first if you want to keep them.', 'Replace')) return;
    await Db.replaceAll(makeSampleCloset(), { ready: true, sample: true });
    resetEditors(); render(); toast('Sample closet loaded.');
  },
  'empty-closet': async () => {
    if (!await confirmDialog('Empty the closet',
      'This removes all clothes, outfits, and plans in this browser. It cannot be undone.', 'Empty closet')) return;
    await Db.replaceAll({ clothing: [], outfits: [], plans: [] }, { ready: true, sample: false });
    resetEditors(); render(); toast('Your closet is empty and ready for your own clothes.');
  }
};
const markPicked = () => {
  const chosen = Object.values(state.studio.items);
  document.querySelectorAll('.drawer-item').forEach(el => el.setAttribute('aria-pressed', chosen.includes(idOf(el))));
};
const refreshPhotoField = () => {
  const { photo, plainPhoto, isCutout } = state.form;
  $('#form-preview').innerHTML = formPreview();
  $('[data-act=browse-photo]').textContent = photo ? 'Change photo' : 'Add a photo';
  $('[data-act=remove-photo]').hidden = !photo;
  $('#cutout-field').hidden = !plainPhoto;
  $('[data-ch=form-cutout]').checked = isCutout;
};

/* ---------- Typing and change handlers ---------- */
const onInput = {
  'header-search': el => setClosetSearch(el.value),
  'closet-search': el => setClosetSearch(el.value),
  'studio-search': el => { state.studio.search = el.value; $('#drawer-list').innerHTML = drawerList(); },
  'outfit-name': el => { state.studio.name = el.value; },
  'plan-activity': el => { state.planner.activity = el.value; },
  'plan-notes': el => { state.planner.notes = el.value; },
  'form-field': el => { state.form[el.name] = el.value; if (el.name === 'colorName') $('#form-preview').innerHTML = formPreview(); }
};
const onChange = {
  'closet-category': el => { state.closet.category = el.value; swap($('#closet-grid'), closetGrid()); },
  'studio-category': el => { state.studio.category = el.value; $('#drawer-list').innerHTML = drawerList(); },
  'outfit-occasion': el => { state.studio.occasion = el.value; },
  'plan-outfit': el => { state.planner.outfitId = Number(el.value); },
  'suggest-occasion': el => { state.suggestions.occasion = el.value; },
  'suggest-preference': el => { state.suggestions.preference = el.value; },
  'form-field': el => { state.form[el.name] = el.value; $('#form-preview').innerHTML = formPreview(); },
  'form-favorite': el => { state.form.isFavorite = el.checked; },
  'form-tag': () => { state.form.occasionTags = [...document.querySelectorAll('[data-ch=form-tag]:checked')].map(el => el.value); },
  'photo-file': async el => {
    const [file] = el.files;
    el.value = '';
    if (!file) return;
    const form = state.form;
    try {
      const { photo, isCutout } = await Photos.read(file);
      if (state.form !== form || !$('#clothing-dialog').open) return;
      Object.assign(form, { photo, isCutout, plainPhoto: isCutout ? null : photo });
      $('#form-error').textContent = '';
      refreshPhotoField();
    } catch (error) { $('#form-error').textContent = error.message; }
  },
  'form-cutout': async el => {
    const form = state.form;
    $('#form-error').textContent = '';
    if (!el.checked) { Object.assign(form, { photo: form.plainPhoto, isCutout: false }); return refreshPhotoField(); }
    el.disabled = true;
    try {
      const photo = await Photos.removeBackground(form.plainPhoto);
      if (state.form === form) Object.assign(form, { photo, isCutout: true });
    } catch (error) {
      $('#form-error').textContent = error.isExpected ? error.message : 'The background could not be removed from this photo.';
    }
    el.disabled = false;
    if (state.form === form && $('#clothing-dialog').open) refreshPhotoField();
  },
  'backup-file': async el => {
    const [file] = el.files;
    el.value = '';
    if (!file) return;
    const data = BackupService.parse(await file.text());
    if (!await confirmDialog('Restore backup',
      `This backup has ${plural(data.clothing.length, 'item')}, ${plural(data.outfits.length, 'outfit')}, and ${plural(data.plans.length, 'plan')}. It replaces everything in this browser.`, 'Restore')) return;
    await Db.replaceAll(data, { ready: true, sample: false });
    resetEditors(); render(); toast('Backup restored.');
  }
};
const onSubmit = {
  'header-search': () => { if (state.page !== 'closet') go('closet'); },
  'save-clothing': async () => {
    const isEditing = Boolean(state.form.id);
    try { await ClothingService.save(state.form.id, state.form); }
    catch (error) {
      $('#form-error').textContent = error.message;
      if (!state.form.name.trim()) $('#clothing-dialog [name=name]').focus();
      return;
    }
    $('#clothing-dialog').close();
    state.suggestions.results = null;
    if (!isEditing) { state.closet.search = ''; state.closet.category = 'All'; $('#header-search').value = ''; }
    render();
    toast(isEditing ? 'Clothing updated.' : 'Clothing added.');
  },
  'save-outfit': async () => {
    const { id, name, occasion, items } = state.studio;
    try {
      state.studio.id = await OutfitService.save(id, name, occasion, items);
      state.studio.error = '';
      toast(id ? 'Outfit updated.' : 'Outfit saved.');
    } catch (error) { state.studio.error = error.message; }
    swap($('#config'), studioConfig());
  },
  'save-plan': async () => {
    const { date, outfitId, activity, notes } = state.planner;
    const replacing = Boolean(OutfitPlanService.forDate(date));
    try {
      await OutfitPlanService.save(date, outfitId, activity, notes);
      selectDate(date);
      toast(replacing ? 'Schedule updated.' : 'Outfit scheduled.');
    } catch (error) { state.planner.error = error.message; }
    render();
  },
  'generate': () => {
    const { occasion, preference } = state.suggestions;
    state.suggestions.results = StyleSuggestionService.generate(ClothingService.all(), occasion, preference);
    render();
  }
};

/* ---------- Wiring ---------- */
const run = async (table, key, element) => {
  try { await table[key]?.(element); } catch (error) { toast(error.message, true); }
};
document.addEventListener('click', event => {
  const element = event.target.closest('[data-act]');
  if (element) run(onClick, element.dataset.act, element);
});
document.addEventListener('input', event => run(onInput, event.target.dataset.in, event.target));
document.addEventListener('change', event => run(onChange, event.target.dataset.ch, event.target));
document.addEventListener('submit', event => {
  if (!event.target.dataset.submit) return;
  event.preventDefault();
  run(onSubmit, event.target.dataset.submit, event.target);
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') toggleMenu(false); });
/* Hovering the donut or its legend shows that category in the middle. */
document.addEventListener('pointerover', event => {
  const center = $('.donut-center');
  if (!center) return;
  const slice = event.target.closest('[data-slice]');
  $('b', center).textContent = slice ? slice.dataset.percent : center.dataset.defaultA;
  $('span', center).textContent = slice ? `${slice.dataset.slice}, ${slice.dataset.count}` : center.dataset.defaultB;
  document.querySelectorAll('.donut path').forEach(path =>
    path.classList.toggle('dim', Boolean(slice) && path.dataset.slice !== slice.dataset.slice));
});
window.addEventListener('hashchange', () => openPage(pageFromHash(), true));

Db.init(makeSampleCloset).then(() => {
  if (!Db.isPersistent) $('#storage-note').textContent = 'Kept until you close this tab';
  openPage(pageFromHash(), false);
});
