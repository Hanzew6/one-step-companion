/* Throwaway interaction prototype: one live task state, local page reminders. */
(() => {
  'use strict';
  const M = window.OneStep, app = window.OneStepCompanion;
  const $ = id => document.getElementById(id);
  const widget = $('pet-widget'), character = $('pet-character'), menu = $('pet-menu');
  const popup = $('pet-popup'), note = $('pet-note'), menuToggle = $('pet-menu-toggle');
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const prefsKey = 'one-step-pet-preferences-v1';
  const today = () => new Date().toLocaleDateString('en-CA');
  const fiveMinutes = 5 * 60 * 1000;
  let menuOpener = menuToggle, popupOpener = character, lastStatus = '';
  let prefs = { quietDate: '', remindAt: Date.now() + fiveMinutes }, temporary = false, moodTimer, drag = null, dragged = false;
  try {
    const saved = JSON.parse(localStorage.getItem(prefsKey));
    if (saved && typeof saved.quietDate === 'string') prefs.quietDate = saved.quietDate;
    if (saved && Number.isFinite(saved.remindAt) && saved.remindAt >= 0) prefs.remindAt = saved.remindAt;
  } catch { temporary = true; }
  const quiet = () => prefs.quietDate === today();
  const resting = state => ['support', 'activity', 'recover'].includes(state.view);
  function savePrefs() { try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch { temporary = true; } status(); }
  function status() {
    const active = prefs.remindAt > 0;
    const paused = remindersPaused(app.snapshot());
    const statusKey = [quiet(), paused, prefs.remindAt, temporary].join('|');
    if (lastStatus === statusKey) return;
    lastStatus = statusKey;
    $('reminder-status').textContent = (quiet() ? '今天安静陪伴 · 仍然可以点我' : paused ? '任务提醒已暂停，仍可点小猫看进度。' : active ? '下次轻提醒：' + new Date(prefs.remindAt).toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'}) + ' · 页面打开时有效' : '这次提醒已送达 · 可以选择稍后再提醒') + (temporary ? ' · 设置仅本次有效' : '');
    $('quiet-toggle').innerHTML = '<span>◌</span>' + (quiet() ? '恢复轻提醒' : '今天暂停提醒');
  }
  function closeMenu() { menu.hidden = true; menuToggle.setAttribute('aria-expanded', 'false'); }

  // ---- the popup beside the kitten ----
  function syncTabs() {
    const view = popup.dataset.mode === 'note' ? '' : app.pane();
    popup.dataset.view = app.inFlow() ? 'flow' : app.pane();
    popup.querySelector('.popup-tabs [data-pet="step"]').setAttribute('aria-pressed', String(view === 'current'));
    popup.querySelector('.popup-tabs [data-pet="open"]').setAttribute('aria-pressed', String(view === 'list'));
  }
  // Sit next to the kitten: usually on its left, on the right when there is no room.
  function place() {
    if (popup.hidden) return;
    if (innerWidth <= 760) { popup.style.left = popup.style.top = popup.style.height = ''; return; }
    const bar = document.querySelector('.desktop-bar').getBoundingClientRect().bottom;
    const width = popup.offsetWidth, height = Math.min(620, innerHeight - bar - 16);
    const cat = character.getBoundingClientRect();
    let left = cat.left - width - 12;
    if (left < 12 && cat.right + 12 + width <= innerWidth - 12) left = cat.right + 12;
    popup.style.height = height + 'px';
    popup.style.left = Math.max(12, Math.min(left, innerWidth - width - 12)) + 'px';
    popup.style.top = Math.max(bar + 8, Math.min(cat.bottom + 48 - height, innerHeight - height - 8)) + 'px';
  }
  function reveal(mode) {
    closeMenu();
    popup.dataset.mode = mode;
    note.hidden = mode !== 'note';
    popup.hidden = false;
  }
  function open(pane) {
    popupOpener = menu.hidden ? character : menuOpener;
    reveal('app');
    app.show(pane);
    syncTabs(); place();
    popup.focus({preventScroll:true});
  }
  function close() {
    popup.hidden = true;
    (popupOpener.offsetParent ? popupOpener : character).focus({preventScroll:true});
    popupOpener = character;
  }
  // Short messages from the kitten appear in the same popup.
  function say(title, detail, items = [], context = '我在这里。', progress = '', own = false) {
    reveal('note');
    $('note-content').innerHTML = `<p class="bubble-context">${esc(context)}</p>${progress ? '<strong class="step-status">'+esc(progress)+'</strong>' : ''}<h2${own ? ' data-verbatim' : ''}>${esc(title)}</h2><p>${esc(detail)}</p>`;
    $('note-actions').innerHTML = items.map(([label, action]) => `<button type="button" data-pet="${action}">${esc(label)}</button>`).join('');
    syncTabs(); place();
    popup.querySelector('.window-scroll').scrollTop = 0;
  }
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const art = $('kitten-art');
  function pose(mood) {
    widget.dataset.mood = mood;
    window.PetWardrobe.paint(art,mood,character.querySelector('.wardrobe-layer').dataset.outfit);
  }
  function animate(mood) {
    clearTimeout(moodTimer);
    pose(mood);
    if (mood !== 'sleep') moodTimer = setTimeout(syncMood, mood === 'stretch' ? 2200 : 2450);
  }
  function syncMood() { pose(resting(app.snapshot()) || quiet() ? 'sleep' : 'idle'); }
  motionPreference.addEventListener('change', () => pose(widget.dataset.mood));
  function showMenu(trigger) { const opening = menu.hidden; menu.hidden = !opening; menuToggle.setAttribute('aria-expanded', String(opening)); clampPosition(); if (opening) { menuOpener = trigger; menu.querySelector('button').focus({preventScroll:true}); } }
  function act(action, trigger) {
    switch (action) {
      case 'open': open('list'); break;
      case 'step': open('current'); break;
      case 'shop': location.assign('shop.html?from=pet'); break;
      case 'menu': showMenu(trigger); break;
      case 'dismiss': close(); break;
      case 'wave': animate('wave'); say('收到，给你一个小小的击掌。', '不用完成任务，也可以来找我。', [['看看下一步', 'step']]); break;
      case 'stretch': animate('stretch'); say('伸——个懒腰。', '你也可以放松一下肩膀。想继续或休息都可以。', [['继续这一步', 'step']]); break;
      case 'snooze':
        prefs.quietDate = ''; prefs.remindAt = Date.now() + fiveMinutes; savePrefs(); syncMood();
        say('好，5 分钟后再轻轻提醒。', '这段时间我会安静待着。页面需要保持打开。', [['知道啦', 'dismiss']]); break;
      case 'quiet':
        prefs.quietDate = quiet() ? '' : today(); prefs.remindAt = quiet() ? 0 : Date.now() + fiveMinutes; savePrefs(); syncMood();
        say(quiet() ? '今天就安静陪着你。' : '轻提醒恢复了。', quiet() ? '不会再主动提醒。想知道下一步，随时点我。' : '5 分钟后提醒一次；休息或停下时不会催你。', [['知道啦', 'dismiss']]); break;
    }
  }
  function remindersPaused(state) {
    const task = M.displayedTask(state);
    return resting(state) || state.view === 'help' || state.view === 'pause' || !!task?.stoppedOn || !task || M.finished(task);
  }
  function deliverReminder() {
    const state = app.snapshot();
    if (quiet() || remindersPaused(state) || document.hidden || !menu.hidden || !popup.hidden || drag) return;
    const task = M.displayedTask(state), step = M.currentStep(state, task.id);
    const stage = step.auxiliary ? '辅助小动作' : `第 ${task.index + 1}/${M.total(task)} 步`;
    const range = M.estimate(state, task.id), minutes = range[0] === range[1] ? range[0] : range.join('–');
    say(step.title, '轻轻提醒一下。' + step.detail, [['看看这一步', 'step'], ['5 分钟后提醒', 'snooze'], ['今天暂停提醒', 'quiet']],
      `${M.info(state, task.id).short} · ${M.deadlineLabel(state, task.id)} · 约 ${minutes} 分钟`, stage, step.custom);
    animate('wave');
    prefs.remindAt = 0; savePrefs();
  }
  window.addEventListener('one-step-change', () => { syncMood(); status(); syncTabs(); });
  document.addEventListener('click', event => {
    // The kitten celebrates when a step is marked done.
    if (event.target.closest('[data-action="finish"]')) animate('wave');
    const control = event.target.closest('[data-pet]');
    if (control && event.detail <= 1) act(control.dataset.pet, control);
    else if (!widget.contains(event.target)) closeMenu();
  });
  // One click opens the popup on the current step; the next click puts it away.
  character.addEventListener('click', event => {
    if (dragged) { dragged = false; return; }
    if (event.detail > 1) return;
    closeMenu();
    if (popup.hidden) open('current'); else close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!menu.hidden) { closeMenu(); menuOpener.focus(); }
      else if (!popup.hidden) close();
      else return;
      event.preventDefault();
    }
    if (!menu.hidden && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); const items = [...menu.querySelectorAll('button')], current = items.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next].focus();
    }
  });
  function clampPosition() {
    if (!widget.style.left) return;
    const rect = widget.getBoundingClientRect();
    widget.style.left = Math.max(10, Math.min(rect.left, innerWidth - rect.width - 10)) + 'px';
    const top = document.querySelector('.desktop-bar').getBoundingClientRect().bottom + 6;
    widget.style.bottom = Math.max(10, Math.min(parseFloat(widget.style.bottom) || 10, innerHeight - rect.height - top)) + 'px';
  }
  character.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const rect = widget.getBoundingClientRect();
    dragged = false; drag = {x:event.clientX, y:event.clientY, left:rect.left, bottom:innerHeight - rect.bottom};
    character.setPointerCapture(event.pointerId);
  });
  character.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!dragged && Math.hypot(dx,dy) < 6) return;
    dragged = true; widget.style.right = 'auto'; widget.style.left = drag.left + dx + 'px'; widget.style.bottom = drag.bottom - dy + 'px'; clampPosition(); place();
  });
  character.addEventListener('pointerup', () => { drag = null; });
  character.addEventListener('pointercancel', () => { drag = null; dragged = false; });
  window.addEventListener('resize', () => { clampPosition(); place(); });
  function checkReminders() {
    if (prefs.quietDate && !quiet()) {
      prefs.quietDate = ''; prefs.remindAt = Date.now() + fiveMinutes; savePrefs(); syncMood();
    }
    if (prefs.remindAt && Date.now() >= prefs.remindAt) deliverReminder();
  }
  setInterval(checkReminders, 1000);
  // Links such as index.html#tasks open the popup on the task list.
  const openFromLink = () => {
    if (location.hash !== '#tasks') return;
    open('list');
    history.replaceState(null, '', location.pathname + location.search);
  };
  window.addEventListener('hashchange', openFromLink);
  syncMood(); savePrefs(); openFromLink();
})();
