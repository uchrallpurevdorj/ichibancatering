// Ichiban Catering — ажилтны хуудас: газар дээр нь үлдэгдэл 50%-ийг авах
(() => {
  const CFG = window.ICHIBAN || {};
  const $ = (id) => document.getElementById(id);
  const views = ['vPin', 'vFind', 'vOrder', 'vQr', 'vDone'];
  const show = (v) => { views.forEach((x) => { $(x).hidden = x !== v; }); window.scrollTo(0, 0); };
  const money = (n) => '₮' + Math.round(+n || 0).toLocaleString('en-US');
  const store = {
    get: () => { try { return localStorage.getItem('ich_staff_pin') || ''; } catch (e) { return ''; } },
    set: (v) => { try { v ? localStorage.setItem('ich_staff_pin', v) : localStorage.removeItem('ich_staff_pin'); } catch (e) {} },
  };
  const MSG = {
    bad_pin: 'PIN буруу байна.',
    pin_locked: 'Олон удаа буруу оруулсан тул 15 минут түр хаагдлаа.',
    pin_not_set: 'PIN тохируулаагүй байна. Эзэмшигчид хэлнэ үү.',
    not_found: 'Ийм кодтой захиалга олдсонгүй. Кодоо шалгана уу.',
    deposit_unpaid: 'Урьдчилгаа төлөгдөөгүй захиалга байна.',
    cancelled: 'Энэ захиалга цуцлагдсан байна.',
    qpay_off: 'QPay одоогоор ажиллахгүй байна. Бэлэн эсвэл дансаар авна уу.',
  };
  let pin = store.get();
  let order = null;
  let poll = null;

  async function api(payload) {
    const r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ pin: pin }, payload)) });
    const j = await r.json();
    if (!j.ok && /pin/.test(j.error || '')) {
      if (j.error === 'bad_pin') { pin = ''; store.set(''); }
      stopPoll(); show('vPin'); $('ePin').textContent = MSG[j.error];
      throw Object.assign(new Error(j.error), { handled: true });
    }
    return j;
  }
  const errText = (e, j) => (j && MSG[j.error]) || 'Холболт тасарлаа. Дахин оролдоно уу.';
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.l = btn.textContent; btn.textContent = label || 'Түр хүлээнэ үү…'; btn.disabled = true; }
    else { btn.textContent = btn.dataset.l || btn.textContent; btn.disabled = false; }
  }

  // 1. PIN
  $('fPin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = e.submitter || $('fPin').querySelector('button');
    pin = $('pin').value.trim(); $('ePin').textContent = '';
    busy(b, true);
    try {
      const j = await api({ action: 'staffLogin' });
      if (j.ok) { store.set(pin); $('pin').value = ''; show('vFind'); $('code').focus(); }
    } catch (err) { if (!err.handled) $('ePin').textContent = errText(err); }
    busy(b, false);
  });
  $('logout').addEventListener('click', () => { pin = ''; store.set(''); show('vPin'); });

  // 2. Код хайх
  $('fFind').addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = e.submitter || $('fFind').querySelector('button');
    const code = $('code').value.trim().toUpperCase(); $('eFind').textContent = '';
    busy(b, true);
    try {
      const j = await api({ action: 'staffOrder', code: code });
      if (j.ok) { order = j.order; renderOrder(); show('vOrder'); }
      else $('eFind').textContent = errText(null, j);
    } catch (err) { if (!err.handled) $('eFind').textContent = errText(err); }
    busy(b, false);
  });

  // 3. Захиалга
  function renderOrder() {
    const o = order;
    $('oCode').textContent = o.code;
    $('oName').textContent = o.name;
    const rows = [['Утас', o.phone], ['Огноо', o.date + ' · ' + o.time], ['Байршил', o.location], ['Сет', o.set + ' · ' + o.people + ' хүн'],
      ['Нийт дүн', money(o.total)], ['Урьдчилгаа', money(o.deposit)]];
    $('oRows').innerHTML = '';
    rows.forEach(([k, v]) => {
      const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v; d.append(dt, dd); $('oRows').append(d);
    });
    $('oBal').textContent = o.full ? '₮0' : money(o.balance);
    const st = $('oState'); st.innerHTML = '';
    const chip = document.createElement('span'); chip.className = 'chip';
    if (o.full) { chip.className += ' ok'; chip.textContent = '✓ Бүрэн төлөгдсөн · ' + (o.paidWith || '') + (o.paidAt ? ' · ' + o.paidAt : ''); }
    else if (/Цуцал|Буцаа/i.test(o.status)) { chip.className += ' bad'; chip.textContent = 'Цуцлагдсан'; }
    else if (o.depositOk) { chip.className += ' ok'; chip.textContent = '✓ Урьдчилгаа төлөгдсөн'; }
    else { chip.className += ' bad'; chip.textContent = 'Урьдчилгаа төлөгдөөгүй'; }
    st.append(chip);
    if (!o.full && !o.depositOk && !/Цуцал|Буцаа/i.test(o.status)) {
      const w = document.createElement('div'); w.className = 'warn';
      w.textContent = 'Урьдчилгаа орж ирээгүй байна. Эзэмшигчтэй шалгаарай. QR гарахгүй.';
      st.append(w);
    }
    const closed = o.full || /Цуцал|Буцаа/i.test(o.status);
    $('oActs').hidden = closed;
    $('bQr').hidden = !o.depositOk;
    $('eOrder').textContent = '';
  }
  $('bBack').addEventListener('click', () => { $('code').value = ''; show('vFind'); $('code').focus(); });

  // QPay QR
  $('bQr').addEventListener('click', async () => {
    const b = $('bQr'); $('eOrder').textContent = '';
    busy(b, true, 'QR үүсгэж байна…');
    try {
      const j = await api({ action: 'staffQr', code: order.code });
      if (j.ok && j.paid) return finish('QPay');
      if (j.ok) {
        $('qCode').textContent = order.code + ' · ' + order.name;
        $('qAmt').textContent = money(j.amount);
        $('qImg').src = 'data:image/png;base64,' + j.qr_image;
        $('eQr').textContent = ''; $('qWait').textContent = 'Төлбөр хүлээж байна…';
        show('vQr'); startPoll();
      } else $('eOrder').textContent = errText(null, j);
    } catch (err) { if (!err.handled) $('eOrder').textContent = errText(err); }
    busy(b, false);
  });
  function startPoll() {
    stopPoll();
    const started = Date.now();
    const tick = async () => {
      if (Date.now() - started > 20 * 60000) { stopPoll(); $('qWait').textContent = 'Хугацаа дууслаа. Буцаад дахин QR гаргана уу.'; return; }
      try {
        const j = await api({ action: 'staffCheck', code: order.code });
        if (j.ok && j.paid) { stopPoll(); finish(j.method || 'QPay'); return; }
        $('eQr').textContent = '';
      } catch (err) { if (!err.handled) $('eQr').textContent = 'Холболт тасарлаа — дахин шалгаж байна…'; else return; }
      poll = setTimeout(tick, 3000);
    };
    poll = setTimeout(tick, 3000);
  }
  function stopPoll() { if (poll) clearTimeout(poll); poll = null; }
  $('qBack').addEventListener('click', () => { stopPoll(); show('vOrder'); });

  // Бэлэн / Данс
  let method = '';
  document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    method = b.dataset.m;
    $('cTitle').textContent = (method === 'cash' ? 'Бэлнээр ' : 'Дансаар ') + money(order.balance) + ' авсан уу?';
    $('cText').textContent = order.code + ' · ' + order.name + '. Баталгаажуулбал захиалга "Бүрэн төлөгдсөн" болно.';
    $('confirm').hidden = false;
  }));
  $('cNo').addEventListener('click', () => { $('confirm').hidden = true; });
  $('cYes').addEventListener('click', async () => {
    const b = $('cYes'); busy(b, true);
    try {
      const j = await api({ action: 'staffManual', code: order.code, method: method });
      $('confirm').hidden = true;
      if (j.ok) finish(j.method);
      else $('eOrder').textContent = errText(null, j);
    } catch (err) { $('confirm').hidden = true; if (!err.handled) $('eOrder').textContent = errText(err); }
    busy(b, false);
  });

  function finish(how) {
    $('dInfo').textContent = order.code + ' · ' + order.name + ' · ' + money(order.balance) + ' (' + String(how).replace(' ✓', '') + ')';
    show('vDone');
  }
  $('dNext').addEventListener('click', () => { order = null; $('code').value = ''; show('vFind'); $('code').focus(); });

  // Эхлэх
  const qc = new URLSearchParams(location.search).get('c');
  if (qc) $('code').value = qc.toUpperCase();
  show(pin ? 'vFind' : 'vPin');
})();
