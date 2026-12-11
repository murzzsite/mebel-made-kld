const LEAD_ENDPOINT = 'https://lead-relay.leestygpt.workers.dev/lead/7R5ZBE3XLW';

(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  $('#year').textContent = new Date().getFullYear();

  /* шапка и меню */
  const header = $('#header'), burger = $('#burger'), nav = $('#nav');
  const fab = $('.fab');
  const onScroll = () => { header.classList.toggle('scrolled', scrollY > 8); fab.classList.toggle('is-off', scrollY < 520); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const setMenu = o => { burger.classList.toggle('is-open', o); nav.classList.toggle('is-open', o); burger.setAttribute('aria-expanded', o); };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $$('a', nav).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  addEventListener('resize', () => { if (innerWidth > 1100) setMenu(false); });

  /* ---------- сцена: чертёж → производство → готовая кухня ---------- */
  const draw = $('#draw'), photo = $('#scenePhoto'), bar = $('#sceneBar'), art = $('#sceneArt');
  const groups = ['.g-dim', '.g-body', '.g-island'].map(s => $$(s + ' .ln', draw));
  const fills = $$('[class*="fill-"]', draw);
  const caps = $$('.cap');
  const clamp = v => Math.max(0, Math.min(1, v));
  let capNow = -1;
  const setScene = p => {
    art.style.setProperty('--p', p);
    // 0-.22 размеры, .18-.5 корпуса и остров, .5-.72 цвет материалов, .74-1 фото
    groups[0].forEach(el => el.style.setProperty('--d', clamp(p / .2)));
    const all = groups[1].concat(groups[2]);
    all.forEach((el, i) => el.style.setProperty('--d', clamp((p - .18 - i * .012) / .2)));
    const f = clamp((p - .5) / .2);
    fills.forEach(el => el.style.setProperty('--f', f));
    const c = clamp((p - .74) / .22);
    photo.style.setProperty('--c', (100 - c * 100) + '%');
    photo.style.setProperty('--edge', c > 0 && c < 1 ? 1 : 0);
    const s = p < .2 ? 0 : p < .5 ? 1 : p < .74 ? 2 : 3;
    if (s !== capNow) { capNow = s; caps.forEach((el, i) => el.classList.toggle('is-on', i === s)); }
    if (bar) art.style.setProperty('--p', p);
  };

  /* ---------- калькулятор (коэффициенты с mebel-made-design.ru) ---------- */
  const cf = $('#calcForm'), len = $('#len'), lenOut = $('#lenOut'), sum = $('#calcSum');
  const grpTop = $('#grpTop'), grpIsland = $('#grpIsland');
  let calcText = '';
  const val = n => cf.querySelector(`input[name="${n}"]:checked`);
  const calc = () => {
    const t = val('type'), kitchen = t.dataset.label === 'Кухня', bath = t.dataset.label === 'Санузел';
    grpIsland.hidden = !kitchen;
    grpTop.hidden = !(kitchen || bath);
    const L = parseFloat(len.value) || 4;
    const base = +t.value, lvl = +val('level').value, fac = +val('facade').value, hw = +val('hw').value;
    const top = grpTop.hidden ? 0 : +val('top').value;
    const isl = kitchen ? +val('island').value : 0;
    // нижняя граница: кухня от 70 000 ₽ за п. м., шкафы и гардеробные от 100 000 ₽
    const floor = kitchen ? L * 70000 : t.dataset.label === 'Шкаф или гардеробная' ? 100000 : 0;
    const min = Math.max(floor, L * base * lvl * fac * hw + top * L + isl), max = min * 1.25;
    lenOut.textContent = L.toFixed(1).replace('.', ',') + ' м';
    sum.textContent = `от ${fmt(min)} до ${fmt(max)} ₽`;
    const parts = [t.dataset.label, L.toFixed(1).replace('.', ',') + ' м', 'комплектация ' + val('level').dataset.label.toLowerCase(), 'фасады ' + val('facade').dataset.label];
    if (!grpTop.hidden) parts.push('столешница ' + val('top').dataset.label);
    parts.push('фурнитура ' + val('hw').dataset.label);
    if (kitchen) parts.push(val('island').dataset.label.toLowerCase());
    calcText = parts.join(', ') + `. Ориентир: от ${fmt(min)} до ${fmt(max)} ₽`;
  };
  cf.addEventListener('change', calc);
  len.addEventListener('input', calc);
  calc();
  const kindSel = $('#kind');
  const pick = v => [...kindSel.options].forEach(o => { if (o.text === v) kindSel.value = o.value; });
  $('#calcSend').addEventListener('click', () => {
    $('#calcField').value = calcText;
    const lbl = val('type').dataset.label;
    pick(lbl === 'Санузел' ? 'Мебель для санузла' : lbl);
    const cm = $('#comment');
    if (!cm.value) cm.value = 'Расчёт с сайта: ' + calcText;
  });
  $$('[data-kind]').forEach(a => a.addEventListener('click', () => pick(a.dataset.kind)));

  /* ---------- форма → Worker → Telegram ---------- */
  const form = $('#leadForm'), note = $('#formNote');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]'), label = btn.querySelector('span'), orig = label.textContent;
    const payload = {};
    new FormData(form).forEach((v, k) => { payload[k] = v; });
    if (payload._gotcha) return;
    if (!payload.name || !payload.phone) { note.textContent = 'Укажите имя и телефон'; return; }
    if (!form.consent.checked) { note.textContent = 'Отметьте согласие на обработку персональных данных'; return; }
    delete payload.consent; delete payload._gotcha;
    payload.source = 'Сайт: кухни и шкафы на заказ';
    btn.disabled = true; label.textContent = 'Отправляем…'; note.textContent = '';
    try {
      const r = await fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      label.textContent = 'Заявка отправлена';
      note.textContent = 'Спасибо, заявка получена. Свяжемся с вами и согласуем замер.';
      form.reset();
    } catch (err) {
      console.warn(err);
      label.textContent = 'Не отправилось';
      note.textContent = 'Позвоните нам: +7 911 850-92-50 или напишите в WhatsApp.';
    } finally {
      setTimeout(() => { label.textContent = orig; btn.disabled = false; }, 3500);
    }
  });

  /* ================= анимации ================= */
  const still = () => { document.documentElement.classList.add('no-anim'); setScene(1); caps.forEach(c => c.classList.add('is-on')); };
  if (reduce || !window.gsap || !window.ScrollTrigger) { still(); return; }
  gsap.registerPlugin(ScrollTrigger);
  setScene(0);

  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ lerp: .1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const t = $(id); if (!t) return;
    e.preventDefault();
    const y = t.getBoundingClientRect().top + scrollY - 70;
    lenis ? lenis.scrollTo(y, { duration: 1.3 }) : scrollTo({ top: y, behavior: 'smooth' });
  }));

  /* вход hero: фото открывается шторкой, спецификация выезжает */
  gsap.from('.hero__text > *', { opacity: 0, y: 26, duration: 1, ease: 'power3.out', stagger: .08, delay: .1 });
  gsap.fromTo('.hero__photo', { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: 1.5, ease: 'expo.inOut', delay: .15 });
  gsap.from('.hero__photo img', { scale: 1.15, duration: 1.9, ease: 'expo.out', delay: .15 });
  gsap.from('.spec > span', { opacity: 0, x: -14, duration: .7, ease: 'power3.out', stagger: .07, delay: 1.2 });

  /* заголовки в масках */
  $$('h2.mask').forEach(h => {
    const t = h.textContent.trim(); h.setAttribute('aria-label', t);
    h.innerHTML = `<span class="ln" aria-hidden="true"><i>${h.innerHTML}</i></span>`;
    gsap.from(h.querySelector('i'), { yPercent: 110, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%' } });
  });

  /* закреплённая сцена */
  ScrollTrigger.create({
    trigger: '#scenePin', start: 'top top',
    end: () => '+=' + Math.round(innerHeight * (innerWidth < 900 ? 2.6 : 3)),
    pin: true, anticipatePin: 1, scrub: .6, invalidateOnRefresh: true,
    onUpdate: self => setScene(self.progress)
  });

  /* проекты: фото чуть плывут относительно текста */
  $$('.proj').forEach(p => {
    gsap.fromTo($('.proj__photos', p), { y: 40 }, { y: -40, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from($$('.sheet div', p), { opacity: 0, x: 20, duration: .7, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: $('.sheet', p) || p, start: 'top 88%' } });
  });

  const rv = sel => {
    const els = $$(sel); if (!els.length) return;
    gsap.set(els, { opacity: 0, y: 24 });
    ScrollTrigger.batch(els, { start: 'top 92%', once: true, onEnter: b => gsap.to(b, { opacity: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .07, overwrite: true }) });
  };
  rv('.rows li'); rv('.terms__list li'); rv('.faq details'); rv('.design__gallery figure');

  /* сумма калькулятора «докручивается» */
  const obs = new MutationObserver(() => gsap.fromTo(sum, { opacity: .35 }, { opacity: 1, duration: .35 }));
  obs.observe(sum, { childList: true });

  addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
