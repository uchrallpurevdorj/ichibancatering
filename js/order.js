// Ichiban Catering — order flow: set + people → details (code) → 50% deposit (QPay) → confirmation mail after payment
(() => {
  const SETS = {
    1: { name: 'SET 1', price: 39000, img: '../assets/set1.jpg' },
    2: { name: 'SET 2', price: 59000, img: '../assets/set2.jpg' },
    3: { name: 'SET 3', price: 79000, img: '../assets/set3.jpg' },
  };
  const MIN = 15, MAX = 1000;
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const go = (el, block) => { if (!el) return; if (window.__lenis) window.__lenis.scrollTo(el, { offset: block === 'center' ? -innerHeight / 3 : -100 }); else el.scrollIntoView({ behavior: 'smooth', block: block || 'start' }); };
  const fmt = n => '₮' + Math.round(n).toLocaleString('en-US');

  const qs = new URLSearchParams(location.search);
  const state = { set: SETS[qs.get('set')] ? +qs.get('set') : 1, people: 50, tables: 'Тийм', step: 1 };

  const people = $('#people'), range = $('#peopleRange'), pErr = $('#peopleErr');

  function out(key, val, attr) {
    $$(`[data-out="${key}"]`).forEach(el => attr ? el.setAttribute(attr, val) : (el.textContent = val));
  }

  function render() {
    const s = SETS[state.set];
    const total = s.price * state.people;
    const dep = total / 2;
    out('set', s.name); out('img', s.img, 'src');
    out('line', `${fmt(s.price)} × ${state.people} хүн`);
    out('unit', fmt(s.price)); out('people', state.people);
    out('total', fmt(total)); out('deposit', fmt(dep)); out('rest', fmt(total - dep));
    $$('.opt').forEach(o => {
      const on = +o.dataset.set === state.set;
      o.classList.toggle('on', on); o.setAttribute('aria-checked', on);
    });
  }

  function setPeople(v, fromRange) {
    let n = parseInt(v, 10);
    if (isNaN(n)) n = MIN;
    n = Math.min(MAX, Math.max(MIN, n));
    state.people = n;
    if (document.activeElement !== people || fromRange) people.value = n;
    range.value = Math.min(300, n);
    pErr.textContent = '';
    render();
  }

  $$('.opt').forEach(o => o.addEventListener('click', () => { state.set = +o.dataset.set; render(); }));
  $('.counter .minus').addEventListener('click', () => setPeople(state.people - 5, true));
  $('.counter .plus').addEventListener('click', () => setPeople(state.people + 5, true));
  range.addEventListener('input', () => setPeople(range.value, true));
  people.addEventListener('input', () => {
    const n = parseInt(people.value, 10);
    if (!isNaN(n) && n < MIN) { pErr.textContent = `Хамгийн багадаа ${MIN} хүн.`; return; }
    setPeople(people.value);
  });
  people.addEventListener('blur', () => setPeople(people.value, true));

  // Steps: 1 set → 2 details (code by Gmail) → 3 deposit
  const CFG = window.ICHIBAN || {};
  const stepper = $$('#stepper li');
  function goStep(n) {
    state.step = Math.max(state.step, n);
    ['#s2', '#s3'].forEach((id, i) => {
      const unlocked = state.step >= i + 2;
      $(id).classList.toggle('locked', !unlocked);
      $(id).setAttribute('aria-disabled', !unlocked);
    });
    stepper.forEach(li => {
      const s = +li.dataset.s;
      li.classList.toggle('on', s === n);
      li.classList.toggle('done', s < n);
    });
    nextBtn.textContent = n === 1 ? 'Үргэлжлүүлэх →' : n === 2 ? 'Мэдээллээ бөглөх ↓' : 'Урьдчилгаа төлөх ↓';
    go($('#s' + n), 'start');
  }

  const nextBtn = $('#next');
  nextBtn.addEventListener('click', () => goStep(state.step === 1 ? 2 : state.step));

  // Mobile: sticky deposit bar while on step 1 and the summary's button is off-screen
  const mbar = $('#mbar');
  if (mbar) {
    let nextVisible = false;
    const sync = () => {
      const show = state.step === 1 && !nextVisible && $('#done').hidden && matchMedia('(max-width: 960px)').matches;
      mbar.classList.toggle('show', show);
      mbar.setAttribute('aria-hidden', !show);
      $('#mbarBtn').tabIndex = show ? 0 : -1;
    };
    new IntersectionObserver(([e]) => { nextVisible = e.isIntersecting; sync(); }).observe(nextBtn);
    $('#mbarBtn').addEventListener('click', () => { goStep(2); sync(); });
    nextBtn.addEventListener('click', () => setTimeout(sync));
    addEventListener('resize', sync);
    window.__mbarSync = sync;
  }

  // Bank details from config
  const B = CFG.BANK || {};
  const row = (label, val, copy) => `<div><span><small>${label}</small><b>${val}</b></span>${copy ? `<button type="button" class="copy" data-copy="${val}">Хуулах</button>` : ''}</div>`;
  $('#bank').innerHTML = row('Банк', B.name || '—', true) + row('Дансны дугаар', B.account || '—', true) + row('Хүлээн авагч', B.holder || '—', true);
  if (CFG.QR) $('#qr').innerHTML = `<img src="${CFG.QR}" alt="Төлбөрийн QR код">Банкны апп-аар уншуулж төлнө`;

  // Copy buttons (delegated, so dynamic ones work)
  document.addEventListener('click', async e => {
    const b = e.target.closest('.copy'); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch (_) {}
    b.textContent = 'Хуулсан'; b.classList.add('ok');
    setTimeout(() => { b.textContent = 'Хуулах'; b.classList.remove('ok'); }, 1500);
  });

  // Tables toggle
  $$('.toggle button').forEach(b => b.addEventListener('click', () => {
    state.tables = b.dataset.tables;
    $$('.toggle button').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
  }));

  // Date: earliest = now + 48h
  const fDate = $('#fDate'), fTime = $('#fTime');
  const earliest = () => new Date(Date.now() + 48 * 3600 * 1000);
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  fDate.min = ymd(earliest());

  // API (Apps Script: text/plain avoids CORS preflight)
  async function api(payload) {
    if (!CFG.API_URL) return null;
    const r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
    const d = await r.json();
    if (!d.ok) { const e = new Error(d.error || 'Алдаа'); e.full = !!d.full; throw e; }
    return d;
  }
  // ---------- Сул цаг (давхар захиалгаас сэргийлэх) ----------
  const avail = $('#avail');
  const toMin = t => { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const book = { list: null, max: 2, slotHours: 4, at: 0, p: null };
  async function loadBusy(force) {
    if (!CFG.API_URL) return;
    if (!force && book.list && Date.now() - book.at < 60000) return;
    if (book.p && !force) return book.p;
    book.p = api({ action: 'busy' }).then(d => { book.list = d.busy || []; book.max = d.max || 2; book.slotHours = d.slotHours || 4; book.at = Date.now(); })
      .catch(err => console.warn('ICHIBAN busy', err)).finally(() => { book.p = null; });
    return book.p;
  }
  // Тухайн өдрийн захиалгатай цаг, сул завсрууд
  // Нэг захиалга slotHours цаг эзэлнэ; аль ч мөчид зэрэг max хүртэл захиалга авна
  function peakAt(times, t) {
    const G = book.slotHours * 60;
    const pts = [t].concat(times.filter(b => b > t && b < t + G));
    return Math.max(...pts.map(p => times.filter(b => b <= p && p < b + G).length));
  }
  function dayInfo(date) {
    const times = (book.list || []).filter(b => b.date === date).map(b => toMin(b.time)).filter(x => x !== null);
    const taken = times.filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a - b);
    const DAY0 = 7 * 60, DAY1 = 22 * 60, STEP = 30;  // 07:00–22:00 хооронд санал болгоно
    const wins = [];
    for (let m = DAY0; m <= DAY1; m += STEP) {
      if (peakAt(times, m) >= book.max) continue;
      const last = wins[wins.length - 1];
      if (last && last[1] === m - STEP) last[1] = m; else wins.push([m, m]);
    }
    return { times, taken, wins };
  }
  function clashes(date, time) {
    const t = toMin(time); if (t === null) return [];
    const { times } = dayInfo(date), G = book.slotHours * 60;
    return peakAt(times, t) >= book.max ? times.filter(b => Math.abs(b - t) < G).sort((a, b) => a - b) : [];
  }
  const staffBox = q => `<div class="staff"><span><b>${q}</b> Ажилтантай холбогдвол боломжтой эсэхийг шалгаад тохирно.</span>` +
    `<div><a href="tel:+97688029415">📞 8802-9415</a><a href="https://m.me/uurshop" target="_blank" rel="noopener">💬 Messenger</a></div></div>`;
  function renderAvail() {
    if (!avail) return;
    const date = fDate.value, time = fTime.value;
    avail.className = 'f full avail';
    if (!date) { avail.innerHTML = '<span>Огноо сонгоход тухайн өдрийн <b>сул цаг</b> энд харагдана. (Өнөөдрөөс 48 цагийн дараахаас)</span>'; return; }
    if (!book.list) { avail.innerHTML = book.p ? '<span>Сул цагийг шалгаж байна…</span>' : '<span>Сул цагийг шалгаж чадсангүй — захиалга илгээхэд бид дахин шалгана.</span>'; return; }
    const { times, taken, wins } = dayInfo(date);
    const bad = clashes(date, time);
    fTime.closest('.f').classList.toggle('bad', bad.length > 0);
    if (!taken.length) { avail.classList.add('free'); avail.innerHTML = '✓ <b>Энэ өдөр бүх цаг сул байна.</b>'; return; }
    const t = toMin(time), G = book.slotHours * 60;
    const near = t === null ? 0 : times.filter(b => Math.abs(b - t) < G).length;
    const range = ([a, b]) => a === b ? hhmm(a) : `${hhmm(a)}–${hhmm(b)}`;
    const chips = `<div style="margin-top:8px">Захиалгатай цаг:</div><div class="slots">${taken.map(x => `<span>${hhmm(x)}${times.filter(y => y === x).length > 1 ? ' ×' + times.filter(y => y === x).length : ''}</span>`).join('')}</div>`;
    const free = wins.length
      ? `<div style="margin-top:8px">Боломжтой эхлэх цаг:</div><div class="slots">${wins.map(w => `<button type="button" data-time="${hhmm(w[0])}">${range(w)}</button>`).join('')}</div>`
      : '<div style="margin-top:8px"><b>Энэ өдөр сул цаг үлдээгүй.</b> Өөр өдөр сонгоно уу.</div>';
    avail.classList.add(bad.length ? 'clash' : 'some');
    avail.innerHTML = (bad.length
      ? `<b>${time} цаг боломжгүй</b> — энэ үед ${[...new Set(bad)].map(hhmm).join(', ')}-ийн ${bad.length} захиалга зэрэг явагдаж байна. Бид нэг дор ${book.max} захиалга авдаг.`
      : near ? `✓ Таны сонгосон <b>${time}</b> цаг боломжтой. Энэ үед өөр ${near} захиалга явагдаж байгаа ч бид нэг дор ${book.max} захиалга авдаг.`
             : `✓ Таны сонгосон <b>${time || '—'}</b> цаг боломжтой.`) +
      chips + (bad.length || !wins.length ? free + staffBox('Яг энэ цаг танд заавал хэрэгтэй юу?') : free);
  }
  if (avail) {
    loadBusy();
    const onDate = async () => { renderAvail(); await loadBusy(); renderAvail(); };
    fDate.addEventListener('change', onDate); fDate.addEventListener('input', onDate);
    fTime.addEventListener('change', renderAvail); fTime.addEventListener('input', renderAvail);
    avail.addEventListener('click', e => {
      const b = e.target.closest('button[data-time]'); if (!b) return;
      fTime.value = b.dataset.time; renderAvail();
    });
  }

  const localCode = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = 'IC'; for (let i = 0; i < 4; i++) s += c[Math.floor(Math.random() * c.length)]; return s; };

  // Step 2 submit → get code
  const form = $('#orderForm'), fErr = $('#formErr'), sendBtn = $('#sendBtn');
  let order = null;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (order) { goStep(3); return; }
    fErr.textContent = '';
    let bad = [];
    form.querySelectorAll('[required]').forEach(el => {
      const ok = el.value.trim() !== '';
      el.closest('.f').classList.toggle('bad', !ok);
      if (!ok) bad.push(el);
    });
    const phone = $('#fPhone'), email = $('#fEmail');
    if (phone.value && phone.value.replace(/\D/g, '').length !== 8) { phone.closest('.f').classList.add('bad'); bad.push(phone); fErr.textContent = 'Утасны дугаар 8 оронтой байна.'; }
    if (email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { email.closest('.f').classList.add('bad'); bad.push(email); fErr.textContent = 'Gmail хаягаа зөв оруулна уу.'; }
    if (fDate.value && fTime.value && new Date(`${fDate.value}T${fTime.value}`) < earliest()) {
      fDate.closest('.f').classList.add('bad'); bad.push(fDate);
      fErr.textContent = 'Арга хэмжээ одооноос дор хаяж 48 цагийн дараа байх ёстой.';
    }
    if (fDate.value && fTime.value && clashes(fDate.value, fTime.value).length) {
      fTime.closest('.f').classList.add('bad'); bad.push(fTime);
      fErr.textContent = 'Энэ цагт захиалга дүүрсэн байна. Доорх боломжтой цагаас сонгох эсвэл ажилтантай холбогдоно уу.';
      renderAvail();
    }
    if (bad.length) { if (!fErr.textContent) fErr.textContent = 'Улаанаар тэмдэглэсэн талбаруудыг бөглөнө үү.'; bad[0].focus(); return; }
    if (form.website.value) return; // bot

    const s = SETS[state.set], total = s.price * state.people;
    const data = {
      action: 'create', set: s.name, unit: s.price, people: state.people, total, deposit: total / 2,
      name: $('#fName').value.trim(), phone: phone.value.replace(/\D/g, ''), email: email.value.trim(),
      date: fDate.value, time: fTime.value, location: $('#fLoc').value.trim(),
      type: $('#fType').value, tables: state.tables, note: $('#fNote').value.trim(),
    };
    sendBtn.disabled = true; sendBtn.classList.add('loading'); sendBtn.querySelector('span').textContent = 'Илгээж байна…';
    let res;
    try { res = await api(data); }
    catch (err) {
      if (err && err.message === 'busy') {
        await loadBusy(true); renderAvail();
        fErr.textContent = 'Уучлаарай, яг одоо энэ цагийг өөр хүн захиаллаа. Өөр цаг сонгох эсвэл 8802-9415 руу залгаж ажилтантай тохирно уу.';
        fTime.closest('.f').classList.add('bad'); fTime.focus();
        sendBtn.disabled = false; sendBtn.classList.remove('loading'); sendBtn.querySelector('span').textContent = 'Код авах';
        return;
      }
      fErr.textContent = 'Илгээж чадсангүй. Дахин оролдох эсвэл 8802-9415 руу залгана уу. (' + (err && err.message || err) + ')'; console.error('ICHIBAN API', err);
      sendBtn.disabled = false; sendBtn.classList.remove('loading'); sendBtn.querySelector('span').textContent = 'Код авах';
      return;
    }
    order = { ...data, code: res ? res.code : localCode(), emailed: !!(res && res.emailed), createdAt: new Date().toISOString() };
    try { localStorage.setItem('ichiban:lastOrder', JSON.stringify(order)); } catch (_) {}

    const memo = `${order.code} ${order.name} ${order.phone}`;
    $('#oCode').textContent = order.code;
    $('#oMemo').textContent = memo; $('#memoCopy').dataset.copy = memo;
    $('#mailNote').innerHTML = order.emailed
      ? `Код болон төлбөрийн мэдээллийг <b>${order.email}</b> хаяг руу илгээлээ. Spam хавтсаа бас шалгаарай.`
      : 'Энэ кодоо хадгалж аваарай.';
    sendBtn.classList.remove('loading'); sendBtn.classList.add('sent'); sendBtn.querySelector('span').textContent = order.emailed ? 'Код илгээгдлээ ✓' : 'Код гарлаа ✓';
    form.querySelectorAll('input,select,textarea,.toggle button').forEach(el => el.disabled = true);
    $('#s1').classList.add('locked');
    if (res && res.qpay) {
      showQpay(res.qpay);
      $('#mailNote').innerHTML = `Урьдчилгаа төлөгдмөгц захиалга баталгаажиж, <b>${order.email}</b> хаяг руу баталгаажуулах имэйл очно.`;
    }
    goStep(3);
  });
  form.addEventListener('input', e => { const f = e.target.closest('.f'); if (f) f.classList.remove('bad'); fErr.textContent = ''; });

  // QPay: bank app deeplinks + QR + auto-confirm
  function showDone(viaQpay) {
    if (viaQpay) {
      $('#doneTitle').textContent = 'Төлбөр орлоо — захиалга баталгаажлаа';
      $('#doneText').innerHTML = `Баталгаажуулах имэйлийг <b>${order.email}</b> хаяг руу илгээлээ (Spam хавтсаа бас шалгаарай). Бид тантай удахгүй утсаар холбогдоно. Захиалгын код: <b id="doneCode" style="color:var(--ink)"></b>`;
    }
    $('#doneCode').textContent = order.code;
    $('#doneSum').textContent = `${order.set} · ${order.people} хүн · ${order.date} ${order.time} · Нийт ${fmt(order.total)}`;
    ['#s1', '#s2', '#s3'].forEach(id => $(id).hidden = true);
    $('#done').hidden = false;
    nextBtn.hidden = true;
    stepper.forEach(li => { li.classList.remove('on'); li.classList.add('done'); });
    // Хуудас богиносох тул layout шинэчлэгдсэний дараа гүйлгэнэ
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = $('#done');
      if (window.__lenis) { window.__lenis.resize && window.__lenis.resize(); window.__lenis.scrollTo(el, { offset: -100, immediate: true }); }
      else window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 100);
    }));
  }
  function showQpay(q) {
    $('#manualPay').hidden = true;
    $('#qpayBox').hidden = false;
    // Компьютер дээр банкны апп нээгдэхгүй → QR томоор, утсан дээр банкны товчнууд
    const desk = matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth > 960 && !!q.qr_image;
    $('#qpayBox').classList.toggle('desk', desk);
    if (desk) $('.qpay-head span').innerHTML = 'Компьютер дээрээс банкны апп нээгдэхгүй тул доорх <em>QR кодыг утасныхаа банкны аппаар</em> уншуулж төлнө.';
    $('#qpayBanks').innerHTML = (q.urls || []).map(u =>
      `<a class="bank-app" href="${u.link}"><img src="${u.logo}" alt="" loading="lazy"><span>${u.description || u.name}</span></a>`).join('');
    if (q.qr_image) $('#qpayQr').src = 'data:image/png;base64,' + q.qr_image;
    else $('.qpay-qr').hidden = true;
    let tries = 0;
    const poll = setInterval(async () => {
      if (++tries > 240) { clearInterval(poll); return; } // ~20 мин
      try {
        const r = await api({ action: 'check', code: order.code });
        if (r && r.paid) { clearInterval(poll); showDone(true); }
      } catch (_) {}
    }, 5000);
  }

  // Step 3: confirm deposit
  const paid = $('#paid'), finish = $('#finishBtn'), payErr = $('#payErr');
  paid.addEventListener('change', () => { finish.disabled = !paid.checked; });
  finish.addEventListener('click', async () => {
    if (!order || !paid.checked) return;
    finish.disabled = true; finish.textContent = 'Илгээж байна…'; payErr.textContent = '';
    try { await api({ action: 'paid', code: order.code }); }
    catch (_) { /* order already saved; owner sees it in the Sheet */ }
    showDone();
  });

  render();
})();
