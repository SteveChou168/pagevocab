(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const D = JSON.parse($('#data').textContent), W = D.words, L = D.L, P = D.P, SPEAKER = $('#speaker').innerHTML;
  const esc = (s) => { const e = document.createElement('i'); e.textContent = s; return e.innerHTML; };
  const first = (w) => W[w][2].split('；')[0];
  const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };

  // The browser's English voice, as the app uses the phone's.
  const synth = window.speechSynthesis;
  const voice = () => synth && synth.getVoices().find((v) => /^en[-_]US/i.test(v.lang)) || synth && synth.getVoices().find((v) => /^en/i.test(v.lang));
  function speak(w) {
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(w), v = voice();
    if (v) u.voice = v;
    u.lang = v ? v.lang : 'en-US'; u.rate = 0.9;
    synth.speak(u);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) speak(b.dataset.say); });
  const sayButton = (w, label) => synth ? `<button class="speak" type="button" data-say="${w}" aria-label="${esc(label || L.speak)}">${SPEAKER}</button>` : '';

  // The passage
  const range = $('#lrange'), tokens = $$('#page [data-w]'), entry = $('#entry');
  let picked = new Set(D.levels[1]), open = 'volunteer';
  const marked = (s, w) => esc(s).replace(new RegExp('\\b' + W[w][4] + '\\b', 'i'), (t) => '<b>' + t + '</b>');
  function paint() {
    tokens.forEach((t) => { const w = t.dataset.w; t.classList.toggle('on', picked.has(w)); t.setAttribute('aria-pressed', picked.has(w)); t.classList.toggle('open', w === open); });
    $('#lcount').textContent = picked.size ? L.count.replace('{n}', picked.size) : L.zero;
    const [ph, pos, zh, sentence] = W[open];
    entry.innerHTML = `<div class="entry__head"><h3 lang="en">${open}</h3>${sayButton(open)}</div><p class="entry__ph">${D.pos[pos] || ''} <span>/${ph}/</span></p><p class="entry__zh" lang="zh-Hant">${esc(zh)}</p>${sentence ? '<blockquote lang="en">' + marked(sentence, open) + '</blockquote>' : ''}<button class="toggle" type="button">${esc(picked.has(open) ? L.drop : L.add)}</button>`;
  }
  entry.addEventListener('click', (e) => { if (!e.target.closest('.toggle')) return; if (picked.has(open)) picked.delete(open); else picked.add(open); paint(); $('.toggle', entry).focus(); begin(); });
  tokens.forEach((t) => t.addEventListener('click', () => { open = t.dataset.w; paint(); }));
  range.addEventListener('input', () => {
    const i = +range.value, [name, desc] = L.names[i];
    picked = new Set(D.levels[i]);
    $('#lname').textContent = name; $('#ldesc').textContent = desc;
    range.setAttribute('aria-valuetext', name); range.style.setProperty('--at', i / 4);
    if (picked.size && !picked.has(open)) open = [...picked][0];
    paint(); begin();
  });

  // The four kinds of practice
  const card = $('#card'), modes = $$('.modes button');
  let mode = 0, queue = [], at = 0, missed = [], hinted = 0, borrowed = false;
  const set = (html) => { card.innerHTML = `<div class="card__top"><progress max="${queue.length}" value="${at}"></progress><span>${Math.min(at + 1, queue.length)} / ${queue.length}</span></div>` + (borrowed && at === 0 ? '<p class="card__note">' + esc(P.borrowed) + '</p>' : '') + html; };
  function begin(list) {
    borrowed = !list && picked.size < 3;
    queue = shuffle(list || (borrowed ? D.levels[1] : picked)).slice(0, 8);
    at = 0; missed = []; ask();
  }
  const others = (w, key) => shuffle(Object.keys(W).filter((x) => x !== w && W[x][1] === W[w][1] && key(x) !== key(w)).concat(shuffle(Object.keys(W).filter((x) => W[x][1] !== W[w][1])).slice(0, 3))).slice(0, 3);
  const choices = (w, show, lang) => '<div class="opts">' + shuffle([w, ...others(w, show)]).map((x) => `<button type="button" data-pick="${x}" lang="${lang}">${esc(show(x))}</button>`).join('') + '</div><p class="verdict" role="status"></p>';
  function ask() {
    if (at >= queue.length) return summary();
    const w = queue[at], [ph, pos, zh, sentence, surface] = W[w];
    hinted = 0;
    if (mode === 0) set(`<div class="flash"><h3 lang="en">${w}</h3>${sayButton(w)}<p class="entry__ph">/${ph}/</p><div class="flash__back" hidden><p class="entry__zh" lang="zh-Hant">${esc(zh)}</p>${sentence ? '<blockquote lang="en">' + marked(sentence, w) + '</blockquote>' : ''}</div></div><button class="main" type="button" data-do="flip">${esc(P.flip)}</button><div class="two" hidden><button type="button" data-do="unsure">${esc(P.unsure)}</button><button class="main" type="button" data-do="known">${esc(P.known)}</button></div>`);
    if (mode === 1) set(`<div class="flash"><h3 lang="en">${w}</h3>${sayButton(w)}<p class="entry__ph">/${ph}/</p></div>` + choices(w, first, 'zh-Hant'));
    if (mode === 2) set(synth ? `<div class="flash flash--hear"><button class="speak speak--big" type="button" data-say="${w}" aria-label="${esc(P.hear)}">${SPEAKER}</button><p>${esc(P.hear)}</p></div>` + choices(w, (x) => x, 'en') : '<p class="card__note">' + esc(P.novoice) + '</p>');
    if (mode === 3) {
      const blank = sentence ? '<blockquote lang="en">' + esc(sentence).replace(new RegExp('\\b' + surface + '\\b', 'i'), '<u></u>') + '</blockquote>' : '';
      set(`<div class="flash flash--spell"><p class="entry__ph">${D.pos[pos] || ''}, ${esc(P.letters.replace('{n}', w.length))}</p><p class="entry__zh" lang="zh-Hant">${esc(zh)}</p>${blank}</div><form><input lang="en" type="text" aria-label="${esc(P.type)}" placeholder="${esc(P.type)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="24"><div class="two"><button type="button" data-do="hint">${esc(P.hint)}</button><button class="main" type="submit">${esc(P.check)}</button></div></form><p class="verdict" role="status"></p>`);
    }
  }
  function judge(ok, text) {
    const w = queue[at];
    if (!ok) missed.push(w);
    const v = $('.verdict', card);
    v.className = 'verdict ' + (ok ? 'yes' : 'no');
    v.innerHTML = '<span>' + esc(text || (ok ? P.right : P.wrong.replace('{w}', mode === 1 ? first(w) : w))) + '</span><button class="main" type="button" data-do="next">' + esc(P.next) + '</button>';
    $('button', v).focus({ preventScroll: true });
  }
  const step = () => { at++; ask(); };
  function summary() {
    const ok = queue.length - missed.length, again = [...missed];
    card.innerHTML = `<div class="sum"><h3>${esc(missed.length ? P.done.replace('{a}', ok).replace('{b}', queue.length) : P.all)}</h3>${missed.length ? '<p>' + esc(P.missed) + '</p><ul>' + missed.map((w) => `<li><b lang="en">${w}</b><span lang="zh-Hant">${esc(W[w][2])}</span></li>`).join('') + '</ul>' : `<img src="${D.assets}clean.webp" alt="" width="360" height="225">`}</div><button class="main" type="button">${esc(missed.length ? P.retry.replace('{n}', missed.length) : P.again)}</button>`;
    $('.main', card).addEventListener('click', () => begin(again.length ? again : null));
  }
  card.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const w = queue[at], act = b.dataset.do;
    if (act === 'flip') { b.hidden = true; $('.flash__back', card).hidden = false; $('.two', card).hidden = false; $('.two .main', card).focus({ preventScroll: true }); }
    if (act === 'known') step();
    if (act === 'unsure') { missed.push(w); step(); }
    if (act === 'next') step();
    if (act === 'hint') { hinted = Math.min(w.length, hinted + 1); const i = $('input', card); i.value = w.slice(0, hinted); i.focus(); }
    if (b.dataset.pick) {
      $$('[data-pick]', card).forEach((x) => { x.disabled = true; if (x.dataset.pick === w) x.classList.add('yes'); else if (x === b) x.classList.add('no'); });
      judge(b.dataset.pick === w);
    }
  });
  card.addEventListener('submit', (e) => {
    e.preventDefault();
    const w = queue[at], i = $('input', card), said = i.value.trim().toLowerCase();
    if (!said) { i.focus(); return; }
    i.readOnly = true; $('form .two', card).hidden = true;
    if (said === w && hinted) { missed.push(w); judge(true, P.hinted); } else judge(said === w);
  });
  modes.forEach((b) => b.addEventListener('click', () => { mode = +b.dataset.mode; modes.forEach((x) => x.setAttribute('aria-pressed', x === b)); begin(); if (mode === 2) speak(queue[0]); }));

  // The two sample papers
  const kinds = $$('.kinds button'), pdf = $('#pdf');
  kinds.forEach((b) => b.addEventListener('click', () => {
    kinds.forEach((x) => x.setAttribute('aria-pressed', x === b));
    $$('.sheets > div').forEach((s) => { s.hidden = s.dataset.kind !== b.dataset.kind; });
    pdf.href = D.assets + (b.dataset.kind === '0' ? 'quiz_zh.pdf' : 'quiz_en.pdf');
  }));

  const menu = $('.menu');
  document.addEventListener('click', (e) => { if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.open = false; });
  new IntersectionObserver(([x]) => document.body.classList.toggle('past', !x.isIntersecting)).observe($('.hero__get'));
  new IntersectionObserver(([x]) => document.body.classList.toggle('busy', x.isIntersecting)).observe($('.desk'));
  paint(); begin();
})();
