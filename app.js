'use strict';
/* Koala's Fraction Tutor
   The code below is generic: every word, example and accepted answer comes from lesson.json. */

const $ = (s, r = document) => r.querySelector(s);
let L = null;                                   // the lesson (from lesson.json)
const S = { screens: [], i: 0, grade: null, topic: null, voice: false, states: {} };
const synth = window.speechSynthesis || null;

/* ---------- text helpers ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// lesson text -> html.  {a/b} = fraction,  ==x== = the tutor points at x,  \n = new line
function M(str) {
  let h = esc(str);
  h = h.replace(/\{([^{}\/]+)\/([^{}\/]+)\}/g, (m, a, b) =>
    `<span class="frac" role="math" aria-label="${a.replace(/=/g, '')} over ${b.replace(/=/g, '')}">` +
    `<span class="n" aria-hidden="true">${a}</span><span class="d" aria-hidden="true">${b}</span></span>`);
  h = h.replace(/==(.+?)==/gs, '<mark class="pt">$1</mark>');
  return h.replace(/\n/g, '<br>');
}

// lesson text -> something a speech voice can read
function plain(str) {
  return String(str).replace(/==/g, '')
    .replace(/\{([^{}\/]+)\/([^{}\/]+)\}/g, '$1 over $2')
    .replace(/×/g, ' times ').replace(/÷/g, ' divided by ')
    .replace(/\+/g, ' plus ').replace(/=/g, ' equals ')
    .replace(/\bLCD\b/g, 'L C D').replace(/\bLCM\b/g, 'L C M')
    .replace(/\n/g, '. ');
}

/* ---------- voice (optional, off by default, never plays unless the learner turns it on) ---------- */
function speak(text) {
  if (!S.voice || !synth || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(plain(text));
  u.lang = navigator.language && navigator.language.startsWith('en') ? navigator.language : 'en-GB';
  u.rate = 1;
  synth.speak(u);
}
function toggleVoice() {
  S.voice = !S.voice;
  paintVoice();
  if (S.voice) speak(S.lastSay); else if (synth) synth.cancel();
}
function paintVoice() {
  const b = $('#voiceBtn');
  b.textContent = S.voice ? 'Voice on' : 'Voice off';
  b.setAttribute('aria-pressed', String(S.voice));
  if (!synth) { b.disabled = true; b.title = 'Your browser can\'t speak out loud'; }
}

/* ---------- diagrams (pies) ---------- */
function pieSvg(parts, shaded) {
  const cx = 50, cy = 50, r = 45, ink = '#3a1f10';
  const pt = (deg, rad) => [cx + rad * Math.cos(deg * Math.PI / 180), cy + rad * Math.sin(deg * Math.PI / 180)];
  let out = '';
  for (let k = 0; k < parts; k++) {
    const a0 = -90 + 360 * k / parts, a1 = -90 + 360 * (k + 1) / parts;
    const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
    const on = k < shaded;
    out += `<path d="M${cx} ${cy} L${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" ` +
           `fill="${on ? '#2fa8ff' : '#f8f1e4'}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  return `<svg viewBox="0 0 100 100" role="img" aria-label="Circle cut into ${parts} equal parts, ${shaded} shaded">${out}</svg>`;
}
function diagramHtml(d) {
  if (!d) return '';
  if (d.type === 'pie') return `<div class="diagram">${pieSvg(d.parts, d.shaded)}</div>`;
  if (d.type === 'pies') return `<div class="diagram">${d.items.map(i => pieSvg(i.parts, i.shaded)).join('')}</div>`;
  return '';
}

/* ---------- screen list (built from the lesson) ---------- */
function buildScreens() {
  const les = L.lesson, s = [];
  s.push({ kind: 'welcome', stage: 0 });
  s.push({ kind: 'topic', stage: 1 });
  s.push({ kind: 'grade', stage: 2 });
  s.push({ kind: 'intro', stage: 3 });
  les.explain.forEach(e => s.push({ kind: e.type, stage: 4, data: e }));
  s.push({ kind: 'watch', stage: 5, data: les.watch });
  s.push({ kind: 'work', stage: 6, mode: 'together', data: les.together });
  s.push({ kind: 'work', stage: 7, mode: 'solo', data: les.solo });
  s.push({ kind: 'finish', stage: 8, data: les.finish });
  S.screens = s;
}
const cur = () => S.screens[S.i];
const st = () => S.states[S.i] || (S.states[S.i] = {});

function go(i) {
  if (i < 0 || i >= S.screens.length) return;
  S.i = i;
  if (synth) synth.cancel();
  render();
}

/* ---------- frame (shared layout) ---------- */
function bubbleInner(say, kind) {
  const pre = kind === 'good' ? '✓ ' : kind === 'warn' ? '→ ' : '';
  return `<div>${pre}${M(say)}</div>`;
}
function methodListHtml(idx) {
  if (idx === undefined || !L.lesson.methodNames) return '';
  return `<ol class="methodlist" aria-label="${esc(L.ui.methodTitle)}"><li class="ml">${esc(L.ui.methodTitle)}</li>` +
    L.lesson.methodNames.map((n, k) => `<li class="m${k === idx ? ' cur' : ''}"${k === idx ? ' aria-current="step"' : ''}><b>${k + 1}</b>${esc(n)}</li>`).join('') + '</ol>';
}
function frame({ cls = '', stage = '', say = '', kind = '', keys = '', actions = '', tutor = true, method, read = '' }) {
  const body = $('#body');
  body.className = 'body ' + cls;
  const spoken = [read, say].filter(Boolean).join('. ');
  S.lastSay = spoken;
  body.innerHTML =
    `<section class="stage" id="stage">${stage}</section>` +
    (tutor ? `<div class="tutor" id="tutor"><img class="avatar" src="koala.png" alt="${esc(L.ui.tutorName)}, your tutor" width="56" height="56">` +
             `<div class="bubble ${kind}" id="bubble" role="status">${say ? bubbleInner(say, kind) : ''}</div>${methodListHtml(method)}</div>` : '') +
    keys + `<div class="actions" id="actions">${actions}</div>`;
  speak(spoken);
}
const btn = (label, act, o = {}) =>
  `<button type="button" class="btn ${o.cls || 'primary'}" data-act="${act}"${o.i !== undefined ? ` data-i="${o.i}"` : ''}${o.dis ? ' disabled' : ''}${o.pressed !== undefined ? ` aria-pressed="${o.pressed}"` : ''}>${label}</button>`;

/* ---------- top bar ---------- */
function paintTop(sc) {
  $('#top').hidden = sc.stage === 0;
  $('#progress').hidden = sc.stage === 0;
  $('#progress').innerHTML = Array.from({ length: 8 }, (_, k) => `<span class="${k < sc.stage ? 'on' : ''}"></span>`).join('');
  $('#stageLabel').textContent = sc.stage >= 4 && sc.stage <= 7 ? L.ui.stages[sc.stage - 4] : (sc.stage === 8 ? 'Done' : '');
  $('#backBtn').classList.toggle('hide', sc.stage <= 0);
  paintVoice();
}

/* ---------- renderers ---------- */
const R = {};

R.welcome = () => frame({
  cls: 'center welcome', tutor: false,
  stage: `<img class="avatar big" src="koala.png" alt="Koala, your tutor"><h1 class="title">${esc(L.ui.welcomeTitle)}</h1>` +
         `<p class="sub">${esc(L.ui.welcomeSub)}</p>${btn(esc(L.ui.welcomeButton), 'next')}`
});

R.topic = () => frame({
  cls: 'center', tutor: false,
  stage: `<h2 class="q">${esc(L.ui.topicTitle)}</h2>` +
         L.topics.map((t, k) => btn(esc(t.label), 'topic', { i: k, cls: t.disabled ? 'ghost' : 'primary', dis: !!t.disabled })).join('')
});

R.grade = () => frame({
  cls: 'center', tutor: false,
  stage: `<h2 class="q">${esc(L.ui.gradeTitle)}</h2><div class="gradegrid">` +
         L.grades.map((g, k) => btn(esc(g), 'grade', { i: k })).join('') +
         `</div><p class="note" style="margin-top:16px">${esc(L.ui.gradeNote)}</p>`
});

R.intro = () => frame({
  cls: 'center',
  stage: `<p class="grade-label">${esc(S.grade || L.grades[0])}</p><h2 class="q" style="margin-bottom:10px">${esc(L.lesson.title)}</h2>`,
  say: L.lesson.intro,
  actions: btn(esc(L.ui.startLesson), 'next')
});

// explain: info (text + optional diagram, optionally revealed block by block)
R.info = sc => {
  const d = sc.data, s = st();
  if (s.b === undefined) s.b = d.reveal ? 0 : d.blocks.length - 1;
  const shown = d.blocks.slice(0, s.b + 1);
  const html = shown.map(b => b.math ? `<div class="mathcard">${M(b.math)}</div>` : `<div class="card">${M(b.text)}</div>`).join('');
  const blockText = b => b.math || b.text;
  frame({
    cls: '',
    read: (d.reveal ? [shown[s.b]] : shown).map(blockText).join('. '),
    stage: `<h2 class="title">${M(d.title)}</h2>${diagramHtml(d.diagram)}${html}`,
    say: shown[s.b].say || d.say || '',
    actions: btn(esc(L.ui.next), 'next') + `<div class="row"><button type="button" class="link" data-act="skip">${esc(L.ui.skip)}</button></div>`
  });
};

// explain: the method, one step at a time
R.method = sc => {
  const d = sc.data, s = st();
  if (s.k === undefined) s.k = 0;
  const items = d.items.slice(0, s.k).map((it, k) => `<div class="step${k === s.k - 1 ? ' now' : ''}">${M(it.text)}</div>`).join('');
  frame({
    read: s.k === 0 ? d.intro : d.items[s.k - 1].text,
    stage: `<h2 class="title">${M(d.title)}</h2><p class="introline">${M(d.intro)}</p>${items}`,
    say: s.k === 0 ? d.say : d.items[s.k - 1].say,
    actions: btn(esc(L.ui.next), 'next') + `<div class="row"><button type="button" class="link" data-act="skip">${esc(L.ui.skip)}</button></div>`
  });
};

// explain: a quick yes / no check (e.g. "Do you know what the LCD is?")
R.choice = sc => {
  const d = sc.data, s = st();
  if (s.c === undefined) s.c = null;
  const opt = s.c === null ? null : d.options[s.c];
  const reveal = opt && opt.reveal ? opt.reveal.map(b => b.math ? `<div class="mathcard">${M(b.math)}</div>` : `<div class="card">${M(b.text)}</div>`).join('') : '';
  frame({
    read: opt ? (opt.reveal || []).map(b => b.math || b.text).join('. ') : d.title,
    stage: `<h2 class="title">${M(d.title)}</h2>${reveal}`,
    say: opt ? opt.say : d.say,
    actions: `<div class="row yn">${d.options.map((o, k) => btn(esc(o.label), 'choose', { i: k, cls: 'ghost', pressed: s.c === k })).join('')}</div>` +
             btn(esc(L.ui.next), 'next', { dis: s.c === null }) +
             `<div class="row"><button type="button" class="link" data-act="skip">${esc(L.ui.skip)}</button></div>`
  });
};

// watch me do one: lines appear one at a time
R.watch = sc => {
  const d = sc.data, s = st();
  if (s.l === undefined) { s.l = 0; s.ans = null; }
  const line = d.lines[s.l], last = s.l === d.lines.length - 1;
  const lis = d.lines.slice(0, s.l + 1).map((l, k) =>
    `<li class="line${k === s.l ? ' now' : ''}"><span class="no">${k + 1}</span><div class="lc">${M(l.math)}` +
    (l.detail ? `<div class="detail">${M(l.detail)}</div>` : '') + '</div></li>').join('');
  let say = line.say, kind = '';
  if (line.ask) {
    if (s.ans === null) say = line.ask.say;
    else { const o = line.ask.options[s.ans]; say = o.say; kind = o.correct ? 'good' : 'warn'; }
  }
  const yn = line.ask ? `<div class="row yn">${line.ask.options.map((o, k) => btn(esc(o.label), 'ask', { i: k, cls: 'ghost', pressed: s.ans === k })).join('')}</div>` : '';
  frame({
    read: line.math + (line.detail ? '. ' + line.detail : ''),
    stage: `<h2 class="title">${M(d.title)}</h2><ol class="lines">${lis}</ol>`,
    say, kind, method: line.method !== undefined ? line.method : -1,
    actions: yn + `<div class="row">${btn(esc(L.ui.previousLine), 'prevline', { cls: 'ghost', dis: s.l === 0 })}` +
             btn(esc(last ? L.ui.myTurn : L.ui.nextLine), 'next', { dis: last && line.ask && s.ans === null }) + '</div>'
  });
  const stg = $('#stage'); if (stg) { stg.scrollTop = stg.scrollHeight; stg.classList.toggle('fadetop', stg.scrollTop > 4); }
};

/* ---------- try together / on your own / quick practice ---------- */
const probOf = sc => sc.data.problems[st().p];
const stepOf = sc => probOf(sc).steps[st().i];

function resetProblem(s, sc) {
  Object.assign(s, { i: 0, top: '', bottom: '', active: 'top', attempts: 0, hints: 0, status: 'input', records: [], finished: false, kind: '' });
  const first = sc.data.problems[s.p].steps[0];
  s.say = s.p === 0 ? (sc.data.intro || first.say || L.ui.quiet) : (sc.data.anotherIntro || L.ui.quiet);
}

function entryInner(step, s) {
  const locked = s.status !== 'input';
  const box = (k, one) => {
    const v = s[k], act = s.active === k && !locked;
    const label = (step.input === 'number' ? 'Your answer' : (k === 'top' ? 'Top number' : 'Bottom number')) + (v ? ', ' + v : ', empty');
    return `<button type="button" class="box${one ? ' one' : ''}${act ? ' active' : ''}${locked ? ' locked' : ''}" data-act="box" data-box="${k}" aria-label="${label}"${locked ? ' disabled' : ''}>${v}${act ? '<span class="caret"></span>' : ''}</button>`;
  };
  const prefix = step.prefix ? `<span class="prefix">${M(step.prefix)}</span>` : '';
  if (step.input === 'number') return prefix + box('top', true);
  return prefix + `<span class="fracin">${box('top')}<span class="bar"></span>${box('bottom')}</span>`;
}
function keypadHtml() {
  const k = (label, key, extra = '', aria = '') => `<button type="button" class="key ${extra}" data-act="key" data-k="${key}"${aria ? ` aria-label="${aria}"` : ''}>${label}</button>`;
  return `<div class="keys" id="keys" role="group" aria-label="Number keypad">` +
    k('1', '1') + k('2', '2') + k('3', '3') + k('⌫', 'del', 'sym', 'Delete') +
    k('4', '4') + k('5', '5') + k('6', '6') + k('↑', 'top', 'sym', 'Top box') +
    k('7', '7') + k('8', '8') + k('9', '9') + k('↓', 'bottom', 'sym', 'Bottom box') +
    '<span></span>' + k('0', '0') + k('→ Next box', 'next', 'fn wide2') + '</div>';
}
function paintEntry() {
  const sc = cur(), s = st(), e = $('#entry');
  if (e) e.innerHTML = entryInner(stepOf(sc), s);
}
function paintKeys() {
  const sc = cur(), s = st(), step = stepOf(sc), keys = $('#keys');
  if (!keys) return;
  const frac = step.input === 'fraction', locked = s.status !== 'input';
  keys.querySelectorAll('button').forEach(b => {
    const k = b.dataset.k; let dis = locked;
    if (k === 'top') dis = dis || !frac || s.active === 'top';
    if (k === 'bottom') dis = dis || !frac || s.active === 'bottom';
    if (k === 'next') dis = dis || !frac;
    b.disabled = dis;
  });
}

R.work = sc => {
  const d = sc.data, s = st();
  if (s.p === undefined) { s.p = 0; resetProblem(s, sc); }
  const prob = d.problems[s.p], n = prob.steps.length;
  const step = prob.steps[Math.min(s.i, n - 1)];
  let stage = '';
  if (d.title) stage += `<h2 class="title">${M(d.title)}</h2>`;
  if (prob.problem) stage += `<div class="workrow"><span class="kicker">${esc(L.ui.workOut)}</span><span class="problem">${M(prob.problem)}</span></div>`;
  if (s.records.length) stage += `<ul class="records">${s.records.map(r => `<li><span class="tick" aria-hidden="true">✓</span>${M(r)}</li>`).join('')}</ul>`;

  if (s.finished) {
    frame({
      stage, say: s.say, kind: s.kind, method: -1,
      actions: sc.mode === 'solo' && s.p < d.problems.length - 1
        ? `<div class="row">${btn('Try another', 'another')}${btn('Finish', 'next', { cls: 'ghost' })}</div>`
        : btn(sc.mode === 'solo' ? 'Finish' : esc(L.ui.continue), 'next')
    });
    return;
  }

  const done = s.status !== 'input';
  if (n > 1) stage += `<hr class="sep"><p class="kicker">${s.i + 1} / ${n}${step.kicker ? ' · ' + M(step.kicker) : ''}</p>`;
  if (step.prompt) stage += `<p class="prompt">${M(step.prompt)}</p>`;
  const entry = `<div class="entry" id="entry">${entryInner(step, s)}</div>`;
  stage += prob.diagram ? `<div class="askcard">${diagramHtml(prob.diagram)}${entry}</div>` : entry;

  const hintLabel = (done || s.hints < step.hints.length) ? L.ui.hint : L.ui.showMe;
  const note = done ? '' : (s.attempts === 0 ? L.ui.tryFirst : (s.hints < step.hints.length ? L.ui.needNudge : L.ui.stuck));
  const actions = (note ? `<p class="note">${esc(note)}</p>` : '') +
    `<div class="row">${btn(esc(hintLabel), 'hint', { cls: 'ghost', dis: done || s.attempts === 0 })}` +
    (done ? btn(esc(L.ui.continue), 'cont') : btn(esc(L.ui.check), 'check')) + '</div>';

  frame({
    read: [d.title && s.i === 0 && s.p === 0 && !s.records.length ? d.title : '', prob.problem && s.i === 0 ? L.ui.workOut + ' ' + prob.problem : '', step.prompt].filter(Boolean).join('. '),
    stage, say: s.say || L.ui.quiet, kind: s.kind, keys: keypadHtml(), actions,
    method: step.method !== undefined ? step.method : undefined
  });
  paintKeys();
  const stg = $('#stage'); if (stg) { stg.scrollTop = stg.scrollHeight; stg.classList.toggle('fadetop', stg.scrollTop > 4); }   // keep the answer box in view
};

/* ---------- checking the learner's line (in code, not in the lesson file) ---------- */
function evaluate(step, s) {
  const ui = L.ui, no = t => ({ say: ui.notQuite + ' ' + t });
  if (step.input === 'number') {
    if (!s.top) return { empty: true, say: ui.emptyNumber };
    const v = +s.top;
    if (step.answers.includes(v)) return { ok: true };
    for (const w of step.wrong || []) {
      if ('value' in w && w.value === v) return no(w.say);
      if ('multipleOf' in w && v > 0 && v % w.multipleOf === 0) return no(w.say);
    }
    return no(step.wrongDefault || ui.defaultWrong);
  }
  if (!s.top || !s.bottom) return { empty: true, say: ui.emptyFraction };
  const t = +s.top, b = +s.bottom;
  if (b === 0) return { say: ui.zeroBottom };
  if (step.answers.some(a => a.top === t && a.bottom === b)) return { ok: true };
  for (const w of step.wrong || []) if (w.top === t && w.bottom === b) return no(w.say);
  // equal in value but not in the form we asked for (e.g. 6/8 when 3/4 is expected)
  if (step.answers.some(a => t * a.bottom === b * a.top)) return no(step.equivalentSay || ui.defaultWrong);
  return no(step.wrongDefault || ui.defaultWrong);
}

function fillAnswer(step, s) {
  const a = step.answers[0];
  if (step.input === 'number') s.top = String(a);
  else { s.top = String(a.top); s.bottom = String(a.bottom); }
}

function doCheck() {
  const sc = cur(), s = st(), step = stepOf(sc);
  if (s.status !== 'input') return;
  const r = evaluate(step, s);
  if (r.empty) { s.say = r.say; s.kind = 'warn'; }
  else if (r.ok) { s.status = 'correct'; s.say = step.correct; s.kind = 'good'; if (step.record) s.records.push(step.record); }
  else { s.attempts++; s.say = r.say; s.kind = 'warn'; }
  R.work(sc);
}

function doHint() {
  const sc = cur(), s = st(), step = stepOf(sc);
  if (s.status !== 'input' || s.attempts === 0) return;
  if (s.hints < step.hints.length) {
    s.say = L.ui.hintLabel + ' ' + step.hints[s.hints]; s.kind = 'warn'; s.hints++;
  } else {                                      // never a dead end: "Show me" does the line with the learner
    fillAnswer(step, s); s.status = 'shown'; s.say = step.reveal; s.kind = ''; if (step.record) s.records.push(step.record);
  }
  R.work(sc);
}

function doContinue() {
  const sc = cur(), s = st(), prob = probOf(sc), n = prob.steps.length;
  if (s.i < n - 1) {
    s.i++; Object.assign(s, { top: '', bottom: '', active: 'top', attempts: 0, hints: 0, status: 'input', kind: '' });
    s.say = prob.steps[s.i].say || L.ui.quiet;
    R.work(sc);
  } else if (n === 1) {
    go(S.i + 1);
  } else {
    s.finished = true; s.say = prob.outro || ''; s.kind = 'good'; R.work(sc);
  }
}

function pressKey(k) {
  const sc = cur(); if (!sc || sc.kind !== 'work') return;
  const s = st(), step = stepOf(sc);
  if (s.finished || s.status !== 'input') return;
  const frac = step.input === 'fraction', f = frac ? s.active : 'top';
  if (/^\d$/.test(k)) { if (s[f].length >= 3) return; s[f] = s[f] === '0' ? k : s[f] + k; }
  else if (k === 'del') { if (s[f]) s[f] = s[f].slice(0, -1); else if (frac && s.active === 'bottom') s.active = 'top'; }
  else if (frac && k === 'top') s.active = 'top';
  else if (frac && k === 'bottom') s.active = 'bottom';
  else if (frac && k === 'next') s.active = s.active === 'top' ? 'bottom' : 'top';
  paintEntry(); paintKeys();
}

/* ---------- finish ---------- */
R.finish = sc => {
  const d = sc.data;
  frame({
    cls: 'center',
    stage: `<h2 class="q">${esc(d.title)}</h2><p class="finish-msg">${esc(d.text)}</p><ol class="recap">${d.recap.map(r => `<li>${M(r)}</li>`).join('')}</ol>`,
    read: d.title + '. ' + d.text + ' ' + d.recap.join(' '),
    say: d.say,
    actions: btn(esc(d.restart), 'restart') + btn(esc(d.topics), 'topics', { cls: 'ghost' })
  });
};

/* ---------- navigation ---------- */
function render() { const sc = cur(); paintTop(sc); R[sc.kind](sc); const b = $('#body'); if (b) window.scrollTo(0, 0); }

function next() {
  const sc = cur(), s = st();
  if (sc.kind === 'info' && sc.data.reveal && s.b < sc.data.blocks.length - 1) { s.b++; return render(); }
  if (sc.kind === 'method' && s.k < sc.data.items.length) { s.k++; return render(); }
  if (sc.kind === 'watch' && s.l < sc.data.lines.length - 1) { s.l++; return render(); }
  go(S.i + 1);
}
function back() {
  const sc = cur(), s = st();
  if (sc.kind === 'info' && sc.data.reveal && s.b > 0) { s.b--; return render(); }
  if (sc.kind === 'method' && s.k > 0) { s.k--; return render(); }
  go(S.i - 1);
}

const ACT = {
  next, back, voice: toggleVoice,
  skip: () => go(S.screens.findIndex(x => x.stage === 5)),
  topic: b => { S.topic = +b.dataset.i; go(S.i + 1); },
  grade: b => { S.grade = L.grades[+b.dataset.i]; go(S.i + 1); },
  choose: b => { st().c = +b.dataset.i; render(); },
  ask: b => { st().ans = +b.dataset.i; render(); },
  prevline: () => { const s = st(); if (s.l > 0) { s.l--; s.ans = null; render(); } },
  box: b => { const sc = cur(), s = st(); if (stepOf(sc).input === 'fraction' && s.status === 'input') { s.active = b.dataset.box; paintEntry(); paintKeys(); } },
  key: b => pressKey(b.dataset.k),
  check: doCheck, hint: doHint, cont: doContinue,
  another: () => { const sc = cur(), s = st(); s.p++; resetProblem(s, sc); R.work(sc); },
  restart: () => { S.states = {}; go(3); },
  topics: () => { S.states = {}; go(1); }
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const f = ACT[b.dataset.act]; if (f) f(b);
});

// laptop keyboard: digits, "/" jumps to the bottom box, arrows, backspace, enter
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !S.screens.length) return;
  const sc = cur(); if (!sc || sc.kind !== 'work') return;
  const s = st();
  if (/^\d$/.test(e.key)) { pressKey(e.key); e.preventDefault(); }
  else if (e.key === 'Backspace') { pressKey('del'); e.preventDefault(); }
  else if (e.key === '/' || e.key === 'ArrowDown') { pressKey('bottom'); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { pressKey('top'); e.preventDefault(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { pressKey('next'); e.preventDefault(); }
  else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    if (s.finished) next(); else if (s.status === 'input') doCheck(); else doContinue();
  }
});

/* ---------- start ---------- */
fetch('lesson.json')
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(j => { L = j; buildScreens(); S.i = 0; render(); })
  .catch(() => {
    $('#top').hidden = true;
    $('#body').innerHTML = '<p style="padding:24px">Sorry, the lesson file (lesson.json) could not be loaded. ' +
      'If you opened index.html straight from your computer, run it through a local server instead (see README.md).</p>';
  });
