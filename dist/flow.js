/* Adding an assignment inside the kitten's popup:
   describe it → answer questions (two pages) → look through and change the steps → start.
   Each piece of text carries its English beside it (data-en), so language.js can switch it exactly. */
window.OneStepFlow = function (host) {
  'use strict';
  const M = window.OneStep, A = window.OneStepAssignment;
  const { esc } = host;
  const t = (zh, en) => `<span data-en="${esc(en)}">${esc(zh)}</span>`;
  const attr = (name, zh, en) => `${name}="${esc(zh)}" data-en-${name}="${esc(en)}"`;
  const btn = (zh, en, action, cl = 'quiet', extra = '') => `<button type="button" class="${cl}" data-action="flow:${action}" ${extra}>${t(zh, en)}</button>`;
  const english = () => document.documentElement.lang === 'en';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hoursZh = n => n >= 60 ? `${Math.floor(n / 60)} 小时${n % 60 ? ` ${n % 60} 分钟` : ''}` : `${n} 分钟`;
  const hoursEn = n => n >= 60 ? `${Math.floor(n / 60)} hr${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const example = () => A.EXAMPLE[english() ? 'en' : 'zh'];
  const isExample = text => text === A.EXAMPLE.zh || text === A.EXAMPLE.en;
  const fresh = () => ({ text: A.EXAMPLE.zh, readText: null, course: '', words: null, due: '', time: '', difficulty: null, progress: null, hours: 'estimate', length: 25, rest: 5 });

  // What has been typed or chosen stays here while the student moves back and forth.
  let draft = fresh(), view = null, listening = null;
  let held = '';
  let error = '', editInfo = false, open = 0, editing = null, removing = false, from = 'new';

  const planTask = () => host.state().tasks.find(task => task.plan) || null;
  const exists = () => host.state().tasks.some(task => task.id === 'paper');
  // Stopping before the sentence arrives puts back what was in the box.
  function stopListening() {
    if (listening === null) return;
    clearTimeout(listening); listening = null; draft.text = held;
  }
  // The prepared sentence follows the page language until the student changes it.
  document.addEventListener('click', event => {
    if (view === 'describe' && event.target.closest('[data-language]')) setTimeout(() => { if (view === 'describe') host.render(); });
  });
  function go(page, focus = '#flow-title') {
    stopListening(); view = page; error = ''; removing = false;
    host.render(focus); host.top();
  }
  const heading = (zh, en) => `<h2 id="flow-title" tabindex="-1">${t(zh, en)}</h2>`;
  const back = (zh, en, action) => `<button type="button" class="text-button flow-back" data-action="flow:${action}"><span aria-hidden="true">← </span>${t(zh, en)}</button>`;
  const problem = () => error ? `<p class="flow-error" role="alert">${t(...error)}</p>` : '';
  const replaceNote = () => exists() ? `<div class="flow-note"><p>${t('清单里已经有一篇课程论文。生成新步骤会替换它原来的步骤和进度。', 'A course essay is already on your list. New steps will replace its steps and progress.')}</p>${planTask() ? btn('查看现在的步骤', 'View current steps', 'view-current', 'text-button') : ''}</div>` : '';

  function describe() {
    const wait = listening !== null;
    if (isExample(draft.text)) draft.text = example();
    const offer = error && error[2] ? btn('用这个例子', 'Use this example', 'example', 'quiet') : '';
    return `${back('返回任务清单', 'Back to task list', 'list')}${heading('这次要做什么任务？', 'What’s the task?')}
      <textarea id="flow-text" rows="4" maxlength="300" ${wait ? 'readonly' : ''} aria-labelledby="flow-title" aria-describedby="flow-hint" ${wait ? '' : attr('placeholder', A.EXAMPLE.zh, A.EXAMPLE.en)}>${esc(draft.text)}</textarea>
      <p id="flow-hint" class="flow-hint">${t('说说要做什么、什么时候截止。说得越详细，生成的步骤就越准确、越有帮助。', 'Say what you need to do and when it’s due. The more detail you give, the more accurate and helpful your steps will be.')}</p>
      <div class="flow-voice">${wait ? `<button type="button" class="quiet listening" disabled>${t('正在听…', 'Listening…')}</button>${btn('停止', 'Stop', 'voice-stop', 'text-button')}` : `<button type="button" class="quiet" data-action="flow:voice"><span aria-hidden="true">🎙 </span>${t('语音输入', 'Speak')}</button>`}</div>
      ${problem()}${offer}${replaceNote()}
      ${btn('下一步', 'Next', 'to-q1', 'primary', wait ? 'disabled' : '')}`;
  }

  const choices = (field, options, label) => `<div class="flow-choices" role="group" aria-labelledby="${label}">${options.map(([value, zh, en]) => `<button type="button" class="chip" data-action="flow:set:${field}:${value}" aria-pressed="${String(draft[field]) === String(value)}">${t(zh, en)}</button>`).join('')}</div>`;
  const question = (id, zh, en, body) => `<section class="flow-question"><h3 id="${id}">${t(zh, en)}</h3>${body}</section>`;

  function summary() {
    const words = draft.words ? ` · ${t(draft.words + ' 字', draft.words + ' words')}` : '';
    const name = draft.course === '教育心理学' ? t('教育心理学课程论文', 'Educational psychology course essay')
      : t('课程论文', 'Course essay') + (draft.course ? ` · <span data-verbatim>${esc(draft.course)}</span>` : '');
    if (!editInfo) return `<div class="flow-summary"><p>${name}${words}</p>${btn('修改', 'Edit', 'edit-info', 'text-button')}</div>`;
    return `<div class="flow-info"><label>${t('课程', 'Course')}<input id="flow-course" maxlength="40" value="${esc(draft.course === '教育心理学' && english() ? 'Educational psychology' : draft.course)}"></label>
      <label>${t('字数', 'Word count')}<input id="flow-words" type="number" inputmode="numeric" min="1" max="99999" value="${draft.words || ''}"></label>
      ${btn('改好了', 'Done', 'edit-info', 'small-primary')}</div>`;
  }

  function aboutPaper() {
    return `${back('返回', 'Back', 'describe')}<p class="flow-count">1 / 2</p>${heading('关于这篇论文', 'About this paper')}
      ${summary()}
      ${question('q-due', '什么时候交？', 'When is it due?', `<div class="flow-due"><label>${t('日期', 'Date')}<input id="flow-date" type="date" min="${host.state().date}" max="2099-12-31" value="${esc(draft.due)}"></label><label>${t('时间', 'Time')}<input id="flow-time" type="time" value="${esc(draft.time)}"></label></div>`)}
      ${question('q-hard', '你觉得这篇论文有多难？', 'How hard does this paper feel?', choices('difficulty', [['easy', '不太难', 'Not too hard'], ['some', '有点难', 'A bit hard'], ['hard', '很难，不知道从哪开始', 'Very hard. I don’t know where to start.']], 'q-hard'))}
      ${question('q-now', '现在做到哪了？', 'Where are you now?', choices('progress', [['none', '还没开始', 'Not started'], ['read', '读过要求', 'Read the requirements'], ['sources', '找到一些资料', 'Found some sources'], ['draft', '写了一部分', 'Written some of it']], 'q-now'))}
      <div class="flow-actions">${problem()}${btn('下一步', 'Next', 'to-q2', 'primary')}</div>`;
  }

  // The three time questions: drag, press − or +, or type an exact amount. Counted in minutes.
  const TIMES = {
    hours: { min: 1, max: 5999, low: 30, from: 60, to: 900, step: 30 },
    length: { min: 1, max: 120, low: 5, from: 10, to: 60, step: 5 },
    rest: { min: 0, max: 60, low: 0, from: 0, to: 30, step: 5 }
  };
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const remaining = () => A.steps().slice(A.DONE[draft.progress || 'none']);
  const needed = () => remaining().reduce((sum, step) => sum + step.minutes, 0);
  // null means "estimate for me".
  const chosen = field => field !== 'hours' ? draft[field] : draft.hours === 'estimate' ? null : Math.round(draft.hours * 60);
  function choose(field, minutes) {
    if (field !== 'hours') draft[field] = minutes;
    else draft.hours = minutes === null ? 'estimate' : minutes / 60;
  }
  const nearest = field => { const { from, to, step } = TIMES[field]; return clamp(Math.round((chosen(field) ?? needed()) / step) * step, from, to); };
  const sliderValue = field => chosen(field) === null ? nearest(field) : clamp(chosen(field), TIMES[field].from, TIMES[field].to);
  function boxValues() {
    const have = chosen('hours');
    return { 'flow-hours-h': have === null ? '' : Math.floor(have / 60), 'flow-hours-m': have === null ? '' : have % 60, 'flow-length': draft.length, 'flow-rest': draft.rest };
  }
  // A demo preview. With the default answers it matches the prepared step list.
  function preview() {
    const steps = remaining(), need = needed(), have = chosen('hours');
    const work = have === null ? need : Math.min(have, need);
    const n = clamp(Math.round(steps.length * (work / need) * 25 / draft.length), 1, work);
    const each = Math.min(draft.length, work), pause = (n - 1) * draft.rest;
    return `<b>${t(`约 ${n} 步，每步约 ${each} 分钟`, `About ${count(n, 'step', 'steps')}, about ${each} min each`)}</b><span>${t(`做任务 ${hoursZh(work)} · ${pause ? '休息 ' + hoursZh(pause) : '不休息'}`, `Work ${hoursEn(work)} · ${pause ? 'Breaks ' + hoursEn(pause) : 'No breaks'}`)}</span>`;
  }
  // Updates the page in place, so dragging and typing are never interrupted.
  function paint(typing = null) {
    const values = boxValues();
    for (const [id, value] of Object.entries(values)) {
      const box = document.getElementById(id);
      if (box && !(typing && id.startsWith(typing))) box.value = value;
    }
    for (const field of Object.keys(TIMES)) {
      const slider = document.getElementById(`flow-${field}-range`);
      if (slider) { slider.value = sliderValue(field); slider.closest('.slide-row').classList.toggle('auto', chosen(field) === null); }
    }
    document.querySelector('[data-action="flow:estimate"]')?.setAttribute('aria-pressed', String(draft.hours === 'estimate'));
    const shown = document.getElementById('flow-preview');
    if (shown) shown.innerHTML = preview();
  }
  function limitNote(field, text) {
    const note = document.getElementById(`flow-limit-${field}`);
    if (!note) return;
    note.hidden = !text; note.innerHTML = text ? t(...text) : '';
  }
  function typed(target, done) {
    const digits = target.value.replace(/\D/g, '');
    if (digits !== target.value) target.value = digits;
    const field = target.id.split('-')[1], { min, max } = TIMES[field];
    let total, empty;
    if (field === 'hours') {
      const h = document.getElementById('flow-hours-h').value, m = document.getElementById('flow-hours-m').value;
      empty = h === '' && m === ''; total = Number(h) * 60 + Number(m);
    } else { empty = digits === ''; total = Number(digits); }
    // Say straight away when a number is out of range, so nothing moves just as a button is pressed.
    const fit = () => {
      const kept = clamp(total, min, max);
      choose(field, kept);
      limitNote(field, kept === total ? null : field === 'hours'
        ? ['最多可以填 99 小时 59 分钟。', 'The most you can enter is 99 hr 59 min.']
        : [`可以填 ${min}–${max} 分钟，会按 ${kept} 分钟算。`, `Enter ${min}–${max} min. We’ll use ${kept} min.`]);
    };
    const nothing = empty || field === 'hours' && total === 0;
    if (!done) {
      if (nothing) { limitNote(field, null); return; }
      fit(); paint(target.id.startsWith('flow-hours') ? 'flow-hours' : target.id); return;
    }
    if (field === 'hours' && nothing) choose(field, null);
    else if (!empty) fit();
    paint();
  }
  function timeQuestion(field, id, zh, en) {
    const { from, to, step } = TIMES[field], values = boxValues();
    const box = (boxId, unitZh, unitEn) => `<label class="time-box"><input id="${boxId}" type="text" inputmode="numeric" autocomplete="off" maxlength="${boxId === 'flow-hours-h' ? 2 : 3}" value="${values[boxId]}" placeholder="–" aria-describedby="${id}">${t(unitZh, unitEn)}</label>`;
    const boxes = field === 'hours'
      ? box('flow-hours-h', '小时', 'hr') + box('flow-hours-m', '分钟', 'min') + `<button type="button" class="chip" data-action="flow:estimate" aria-pressed="${draft.hours === 'estimate'}">${t('帮我估计', 'Estimate for me')}</button>`
      : box('flow-' + field, '分钟', 'min');
    const nudge = (way, sign, zhName, enName) => `<button type="button" class="quiet" data-action="flow:nudge:${field}:${way}" ${attr('aria-label', zhName, enName)}>${sign}</button>`;
    const slide = `<div class="slide-row${chosen(field) === null ? ' auto' : ''}">${nudge(-1, '−', '减少', 'Less')}<input id="flow-${field}-range" type="range" min="${from}" max="${to}" step="${step}" value="${sliderValue(field)}" aria-labelledby="${id}">${nudge(1, '+', '增加', 'More')}</div>`;
    // Available time has two boxes, so its slider sits underneath; the others share one line.
    return question(id, zh, en, `${field === 'hours' ? `<div class="time-row">${boxes}</div>${slide}` : `<div class="time-line">${boxes}${slide}</div>`}<p id="flow-limit-${field}" class="flow-hint" role="status" hidden></p>`);
  }
  function yourTime() {
    return `${back('返回', 'Back', 'back-q1')}<p class="flow-count">2 / 2</p>${heading('时间安排', 'Your time')}
      ${timeQuestion('hours', 'q-hours', '截止前，你能在这篇论文上花多少时间？', 'How much time can you spend on this paper before it’s due?')}
      ${timeQuestion('length', 'q-length', '你希望每一步多长时间？', 'How long do you want each step to be?')}
      ${timeQuestion('rest', 'q-rest', '每做完一步，想休息多久？', 'How long a break do you want after each step?')}
      ${replaceNote()}<div class="flow-actions"><div id="flow-preview" class="flow-preview" aria-live="polite">${preview()}</div>${btn('生成步骤', 'Create my steps', 'create', 'primary')}</div>`;
  }
  // A number box is selected when entered, so typing replaces what is there.
  document.addEventListener('focusin', event => {
    const box = event.target;
    if (box.matches?.('.time-box input')) setTimeout(() => { if (document.activeElement === box) box.select(); });
  });

  // ---- the step list ----
  const stepName = step => step.key ? t(step.title, A.STEPS[Number(step.key.slice(1)) - 1]?.[3] || step.title) : `<span data-verbatim>${esc(step.title)}</span>`;
  const shownTitle = step => step.key && english() ? A.STEPS[Number(step.key.slice(1)) - 1]?.[3] || step.title : step.title;
  const copy = task => task.plan.steps.map(step => ({ ...step }));
  const stageEnd = (steps, phase) => steps.filter(step => step.phase <= phase).length;
  function editor(task) {
    const steps = task.plan.steps, at = steps.findIndex(step => step.id === editing.id);
    const canMove = to => !editing.isNew && at >= 0 && to >= task.index && steps[to]?.phase === editing.phase;
    const lengths = [...new Set([...M.MINUTES, editing.minutes])].sort((a, b) => a - b);
    return `<div class="step-editor"><label for="flow-step-title">${t('这一步做什么', 'What to do in this step')}</label>
      <textarea id="flow-step-title" rows="3" maxlength="120" ${attr('placeholder', '写下这一步要做什么', 'Write what to do in this step')}>${esc(editing.title)}</textarea>
      <label class="inline-label">${t('时间', 'Time')}<select id="flow-step-minutes">${lengths.map(n => `<option value="${n}" data-en="${n} min" ${n === editing.minutes ? 'selected' : ''}>${n} 分钟</option>`).join('')}</select></label>
      ${problem()}
      ${editing.isNew ? '' : `<div class="editor-row">${btn('上移', 'Move up', 'move:-1', 'chip', canMove(at - 1) ? '' : 'disabled')}${btn('下移', 'Move down', 'move:1', 'chip', canMove(at + 1) ? '' : 'disabled')}${removing ? btn('确认删除', 'Confirm delete', 'delete', 'chip danger') : btn('删除', 'Delete', 'delete', 'chip', steps.length > 1 ? '' : 'disabled')}</div>`}
      <div class="editor-row end">${btn('取消', 'Cancel', 'cancel-edit', 'text-button')}${btn('保存这一步', 'Save step', 'save-step', 'small-primary')}</div></div>`;
  }
  function stage(task, phase) {
    const steps = task.plan.steps, mine = steps.map((step, i) => [step, i]).filter(([step]) => step.phase === phase);
    const minutes = mine.reduce((sum, [step]) => sum + step.minutes, 0), isOpen = open === phase;
    const allDone = mine.length && mine.every(([, i]) => i < task.index);
    const info = t(`${mine.length} 步 · ${hoursZh(minutes)}`, `${count(mine.length, 'step', 'steps')} · ${hoursEn(minutes)}`);
    let body = '';
    if (isOpen) {
      const rows = mine.map(([step, i]) => {
        if (editing && editing.id === step.id) return `<li>${editor(task)}</li>`;
        const inner = `<span class="step-num" aria-hidden="true">${i < task.index ? '✓' : i + 1}</span><span class="step-name">${stepName(step)}<small>${t(`${step.minutes} 分钟`, `${step.minutes} min`)}${i < task.index ? ' · ' + t('已完成', 'Done') : i === task.index ? ' · ' + t('现在这一步', 'Current step') : ''}</small></span>`;
        return i < task.index ? `<li><div class="step-row done">${inner}</div></li>`
          : `<li><button type="button" class="step-row${i === task.index ? ' now' : ''}" data-action="flow:edit:${step.id}">${inner}<span class="step-edit">${t('修改', 'Edit')}</span></button></li>`;
      }).join('');
      const adding = editing && editing.isNew && editing.phase === phase ? `<li>${editor(task)}</li>` : '';
      const add = !editing?.isNew && stageEnd(steps, phase) >= task.index && steps.length < 60 ? `<li>${btn('＋ 在这个阶段加一步', '+ Add a step here', 'add-step:' + phase, 'text-button add-step')}</li>` : '';
      body = `<ol class="stage-steps">${rows}${adding}${add}</ol>`;
    }
    return `<section class="stage"><button type="button" class="stage-head" data-action="flow:stage:${phase}" aria-expanded="${isOpen}"><span class="stage-arrow" aria-hidden="true">${isOpen ? '▾' : '▸'}</span><b>${t(...A.STAGES[phase])}</b><small>${allDone ? t('已完成', 'Done') : info}</small></button>${body}</section>`;
  }
  function stepList() {
    const task = planTask();
    if (!task) return describe();
    const plan = task.plan, total = plan.steps.length, done = Math.min(task.index, total);
    const minutes = plan.steps.reduce((sum, step) => sum + step.minutes, 0);
    const [, month, day] = plan.due.split('-').map(Number);
    const startZh = task.started ? '回到当前这一步' : done ? `开始第 ${done + 1} 步` : '开始第一步';
    const startEn = task.started ? 'Back to the current step' : `Start step ${done + 1}`;
    return `${from === 'new' ? back('返回问题', 'Back to questions', 'back-q2') : back('返回当前这一步', 'Back to current step', 'to-current')}
      ${heading('查看或修改步骤', 'Check or change your steps')}
      <p class="plan-summary">${t(`${total} 步 · 约 ${hoursZh(minutes)} · ${month} 月 ${day} 日截止`, `${count(total, 'step', 'steps')} · about ${hoursEn(minutes)} · Due ${MONTHS[month - 1]} ${day}`)}</p>
      ${done ? `<p class="flow-hint">${t(`已完成 ${done} 步。`, `${count(done, 'step', 'steps')} done.`)}</p>` : ''}
      <p class="flow-hint">${t('点一个阶段展开，点一步可以修改。', 'Open a stage, then tap a step to change it.')}</p>
      ${A.STAGES.map((_, phase) => stage(task, phase)).join('')}
      <div class="flow-actions${editing ? ' loose' : ''}${from === 'new' && !M.finished(task) ? ' pair' : ''}">${M.finished(task) ? `<p class="flow-hint">${t('这个任务的步骤都做完了。', 'All steps for this task are done.')}</p>` : btn(startZh, startEn, 'start', 'primary')}${from === 'new' ? btn('先保存', 'Save for later', 'save-later', 'quiet') : ''}</div>`;
  }
  function openStage(task) {
    return task.plan.steps[Math.min(task.index, task.plan.steps.length - 1)]?.phase ?? 0;
  }

  // Keeps what is in the open editor. Returns false when it cannot be saved yet.
  function commit(close = true) {
    if (!editing) return true;
    const task = planTask(), title = editing.title.trim().slice(0, 120);
    if (!task) { editing = null; return true; }
    if (!title) {
      if (editing.isNew) { editing = null; return true; }
      error = ['写下这一步要做什么。', 'Write what to do in this step.']; return false;
    }
    const steps = copy(task);
    if (editing.isNew) {
      const at = Math.max(task.index, stageEnd(steps, editing.phase));
      steps.splice(at, 0, { id: editing.id, key: null, title, small: '', minutes: editing.minutes, phase: editing.phase });
      editing.isNew = false;
    } else {
      const step = steps.find(x => x.id === editing.id);
      if (!step) { editing = null; return true; }
      const prepared = step.key && A.STEPS[Number(step.key.slice(1)) - 1];
      // An untouched prepared step keeps both languages; changed wording is the student's own.
      if (title !== step.title && !(prepared && title === prepared[3])) Object.assign(step, { key: null, title, small: '' });
      step.minutes = editing.minutes;
    }
    host.dispatch('EDIT_PLAN', { id: task.id, steps }, null);
    if (close) editing = null;
    return true;
  }

  function readDescription() {
    const text = draft.text.trim();
    if (!text) { error = ['先说说这次要做什么任务。', 'Tell me about the task first.']; return false; }
    if (!A.supported(text)) { error = ['这个演示目前只准备了课程论文的例子。请在描述里写上“论文”。', 'This demo only has a course essay example for now. Include “essay” or “paper” in your description.', true]; return false; }
    // Switching language only rewrites the prepared sentence; answers already changed by hand stay.
    if (text !== draft.readText && !(isExample(text) && isExample(draft.readText))) {
      const found = A.parse(text, host.state().date);
      draft.readText = text;
      draft.course = found.course; draft.words = found.words ?? draft.words;
      if (found.due) { draft.due = found.due; draft.time = found.time; }
    }
    return true;
  }
  function checkDue() {
    if (!draft.due) { error = ['请选择截止日期。', 'Choose a due date.']; return false; }
    if (draft.due < host.state().date) { error = ['这个日期已经过了，请重新选择。', 'That date has passed. Choose another one.']; return false; }
    return true;
  }
  function fail(focus) { host.render(focus); }
  // Keep the whole open step editor in view, not only the box being typed in.
  const showEditor = () => document.querySelector('.step-editor')?.scrollIntoView({ block: 'nearest' });

  function click(action) {
    const [name, a, b] = action.split(':');
    switch (name) {
      case 'new': from = 'new'; editing = null; editInfo = false; go('describe'); break;
      case 'steps': { const task = planTask(); if (!task) return; from = 'current'; editing = null; open = openStage(task); go('steps'); break; }
      case 'view-current': { const task = planTask(); if (!task) return; from = 'current'; editing = null; open = openStage(task); go('steps'); break; }
      case 'list': stopListening(); view = null; host.show('list', '#today-title'); break;
      case 'describe': editInfo = false; go('describe'); break;
      case 'voice':
        error = ''; held = draft.text; draft.text = ''; listening = setTimeout(() => {
          listening = null; draft.text = A.VOICE[english() ? 'en' : 'zh'];
          if (view === 'describe') host.render('[data-action="flow:to-q1"]');
        }, 2600);
        host.render('[data-action="flow:voice-stop"]'); break;
      case 'voice-stop': stopListening(); host.render('[data-action="flow:voice"]'); break;
      case 'example': draft.text = example(); error = ''; host.render('[data-action="flow:to-q1"]'); break;
      case 'to-q1': if (readDescription()) { editInfo = false; go('q1'); } else fail('#flow-text'); break;
      case 'edit-info': editInfo = !editInfo; host.render(editInfo ? '#flow-course' : '[data-action="flow:edit-info"]'); break;
      case 'set': {
        const value = draft[a] === null || typeof draft[a] === 'string' ? b : Number(b);
        // Optional questions can be un-chosen by pressing the same answer again.
        draft[a] = (a === 'difficulty' || a === 'progress') && draft[a] === value ? null : value;
        host.render(`[data-action="flow:${action}"]`); break;
      }
      case 'to-q2': if (checkDue()) { editInfo = false; go('q2'); } else fail('#flow-date'); break;
      case 'back-q1': go('q1'); break;
      case 'estimate': choose('hours', draft.hours === 'estimate' ? nearest('hours') : null); limitNote('hours', null); paint(); break;
      case 'nudge': {
        const { low, max, step } = TIMES[a], way = Number(b), now = chosen(a) ?? nearest(a);
        const next = way > 0 ? (Math.floor(now / step) + 1) * step : (Math.ceil(now / step) - 1) * step;
        choose(a, clamp(next, Math.min(low, now), max)); limitNote(a, null); paint(); break;
      }
      case 'back-q2': if (commit()) go('q2'); else fail('#flow-step-title'); break;
      case 'create': {
        if (!checkDue()) { view = 'q1'; fail('#flow-date'); break; }
        host.dispatch('ADD_PLAN', { plan: A.buildPlan(draft) }, null);
        const task = planTask(); if (!task) return;
        editing = null; open = openStage(task); host.added(); go('steps'); break;
      }
      case 'stage':
        if (!commit()) { fail('#flow-step-title'); break; }
        open = open === Number(a) ? -1 : Number(a); error = ''; host.render(`[data-action="flow:stage:${a}"]`); break;
      case 'edit': {
        if (!commit()) { fail('#flow-step-title'); break; }
        const step = planTask()?.plan.steps.find(x => x.id === a); if (!step) return;
        editing = { id: step.id, isNew: false, phase: step.phase, title: shownTitle(step), minutes: step.minutes };
        error = ''; removing = false; host.render('#flow-step-title'); showEditor(); break;
      }
      case 'add-step': {
        if (!commit()) { fail('#flow-step-title'); break; }
        const task = planTask();
        editing = { id: 'u' + Date.now().toString(36).slice(-8), isNew: true, phase: Number(a), title: '', minutes: task.plan.length };
        error = ''; removing = false; host.render('#flow-step-title'); showEditor(); break;
      }
      case 'cancel-edit': editing = null; error = ''; removing = false; host.render(`[data-action="flow:stage:${open}"]`); break;
      case 'save-step': { const id = editing?.id; if (editing?.isNew && !editing.title.trim()) { error = ['写下这一步要做什么。', 'Write what to do in this step.']; fail('#flow-step-title'); break; } if (commit()) { error = ''; removing = false; host.render(`[data-action="flow:edit:${id}"]`); } else fail('#flow-step-title'); break; }
      case 'move': {
        if (!commit(false)) { fail('#flow-step-title'); break; }
        const task = planTask(), steps = copy(task), at = steps.findIndex(x => x.id === editing.id), to = at + Number(a);
        if (at < task.index || to < task.index || steps[to]?.phase !== steps[at].phase) return;
        [steps[at], steps[to]] = [steps[to], steps[at]];
        removing = false; error = '';
        host.dispatch('EDIT_PLAN', { id: task.id, steps }, null);
        host.render(`[data-action="flow:move:${a}"]:not(:disabled), #flow-step-title`); break;
      }
      case 'delete': {
        if (!removing) { removing = true; host.render('[data-action="flow:delete"]'); break; }
        const task = planTask(), steps = copy(task).filter(x => x.id !== editing.id);
        editing = null; removing = false; error = '';
        host.dispatch('EDIT_PLAN', { id: task.id, steps }, null);
        host.render(`[data-action="flow:stage:${open}"]`); break;
      }
      case 'start': if (commit()) { view = null; host.start(planTask().id); } else fail('#flow-step-title'); break;
      case 'save-later': if (commit()) { view = null; draft = fresh(); host.show('list', '#today-title'); host.notify('已保存到任务清单。'); } else fail('#flow-step-title'); break;
      case 'to-current': if (commit()) { view = null; host.show('current', '#work-title'); } else fail('#flow-step-title'); break;
    }
  }
  function input(target, done = false) {
    const value = target.value;
    switch (target.id) {
      case 'flow-text': draft.text = value; break;
      case 'flow-course': draft.course = /^educational psychology$/i.test(value.trim()) ? '教育心理学' : value; break;
      case 'flow-words': draft.words = /^\d{1,5}$/.test(value) && Number(value) > 0 ? Number(value) : null; break;
      case 'flow-date': case 'flow-time': {
        draft[target.id === 'flow-date' ? 'due' : 'time'] = value; break;
      }
      case 'flow-hours-range': case 'flow-length-range': case 'flow-rest-range': {
        const field = target.id.split('-')[1];
        choose(field, Number(value)); limitNote(field, null); paint(); break;
      }
      case 'flow-hours-h': case 'flow-hours-m': case 'flow-length': case 'flow-rest': typed(target, done); break;
      case 'flow-step-title': if (editing) editing.title = value; break;
      case 'flow-step-minutes': if (editing) editing.minutes = Number(value); break;
    }
  }
  return {
    click, input,
    active: () => view !== null,
    html: () => `<section class="flow-page" data-page="${view}">${{ describe, q1: aboutPaper, q2: yourTime, steps: stepList }[view]()}</section>`,
    // Leaving through the tabs or the kitten keeps what was typed.
    leave() { if (view === null) return; stopListening(); commit(); editing = null; error = ''; view = null; },
    reset() { stopListening(); draft = fresh(); view = null; editing = null; editInfo = false; error = ''; from = 'new'; }
  };
};
