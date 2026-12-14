/* main.js — Luverdense 2027
   Ordem: preloader → scroll suave → revelações → interações → extras.
   Cada bloco é isolado: se um falhar, o resto do site continua de pé.
   O conteúdo nasce visível no HTML; os estados iniciais de animação só são
   aplicados quando o motion está ligado. */
(function () {
  'use strict';

  var root = document.documentElement;
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var motionOn = !prefersReduced;
  var lenis = null;
  var sound = { on: false, ctx: null };

  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);
  root.setAttribute('data-motion', motionOn ? 'on' : 'off');

  function safe(name, fn) { try { fn(); } catch (e) { console.warn('[' + name + ']', e); } }
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ------------------------------------------------------------------ 1. preloader */
  safe('preloader', function () {
    var pre = $('#preloader');
    var skip = $('#skipIntro');
    if (!pre) return;
    if (prefersReduced) { pre.remove(); return; }
    document.body.classList.add('is-locked');
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      pre.classList.add('is-done');
      document.body.classList.remove('is-locked');
      setTimeout(function () { if (pre.parentNode) pre.remove(); ScrollTrigger && ScrollTrigger.refresh(); }, 760);
    }
    if (skip) skip.addEventListener('click', finish);
    setTimeout(finish, 4100);
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape') finish(); });
  });

  /* ------------------------------------------------------------------ 2. scroll suave */
  safe('lenis', function () {
    if (!window.Lenis || prefersReduced) return;
    lenis = new Lenis({ duration: 1.15, smoothWheel: true, touchMultiplier: 1.6 });
    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      var loop = function (t) { lenis.raf(t); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  });

  function goTo(target) {
    var el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -10 });
    else el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
  }

  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id === '#' || !$(id)) return;
      e.preventDefault();
      closeMenu();
      goTo(id);
    });
  });

  /* ------------------------------------------------------------------ 3. revelações */
  safe('reveal', function () {
    if (!hasGSAP || !motionOn) return;

    /* linhas mascaradas */
    $$('[data-split]').forEach(function (h) {
      $$('.l', h).forEach(function (line) {
        var wrap = document.createElement('span');
        wrap.className = 'lw';
        wrap.style.cssText = 'display:block;overflow:hidden;padding-bottom:.1em;margin-bottom:-.1em';
        line.parentNode.insertBefore(wrap, line);
        wrap.appendChild(line);
      });
      var lines = $$('.l', h);
      gsap.set(lines, { yPercent: 110 });
      gsap.to(lines, {
        yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.08,
        scrollTrigger: { trigger: h, start: 'top 86%' }
      });
    });

    /* blocos */
    $$('[data-fade]').forEach(function (el, i) {
      gsap.set(el, { y: 26, opacity: 0 });
      gsap.to(el, {
        y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', delay: (i % 4) * 0.05,
        scrollTrigger: { trigger: el, start: 'top 90%' }
      });
    });

    /* barras de audiência */
    $$('.meter i').forEach(function (bar) {
      gsap.set(bar, { scaleX: 0 });
      gsap.to(bar, { scaleX: 1, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: bar, start: 'top 94%' } });
    });

    /* parallax em camadas */
    $$('[data-speed]').forEach(function (el) {
      var sp = parseFloat(el.getAttribute('data-speed')) || 0.1;
      gsap.to(el, {
        yPercent: sp * 100, ease: 'none',
        scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  });

  /* ------------------------------------------------------------------ 4. contadores */
  safe('counters', function () {
    var nodes = $$('.counter');
    if (!nodes.length) return;
    function fmt(v, dec) {
      return v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    }
    nodes.forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-count'));
      var dec = parseInt(el.getAttribute('data-dec') || '0', 10);
      if (isNaN(target)) return;
      if (!hasGSAP || !motionOn) { el.textContent = fmt(target, dec); return; }
      var obj = { v: 0 };
      el.textContent = fmt(0, dec);
      gsap.to(obj, {
        v: target, duration: 1.8, ease: 'power2.out',
        onUpdate: function () { el.textContent = fmt(obj.v, dec); },
        scrollTrigger: { trigger: el, start: 'top 92%' }
      });
    });
  });

  /* ------------------------------------------------------------------ 5. relógio da partida */
  safe('clock', function () {
    var min = $('#clockMin'), fill = $('#clockFill');
    if (!min) return;
    function update(p) {
      var m = Math.max(0, Math.min(90, Math.round(p * 90)));
      min.textContent = m < 10 ? '0' + m : '' + m;
      if (fill) fill.style.width = (p * 100).toFixed(1) + '%';
    }
    if (hasGSAP) {
      ScrollTrigger.create({
        trigger: document.body, start: 'top top', end: 'bottom bottom',
        onUpdate: function (self) { update(self.progress); }
      });
    } else {
      window.addEventListener('scroll', function () {
        var h = document.body.scrollHeight - window.innerHeight;
        update(h > 0 ? window.scrollY / h : 0);
      }, { passive: true });
    }
    update(0);
  });

  /* ------------------------------------------------------------------ 6. cursor + magnético */
  safe('cursor', function () {
    var cur = $('#cursor');
    if (!cur || !window.matchMedia('(hover:hover)').matches) return;
    var ball = $('.cursor__ball', cur), label = $('.cursor__label', cur);
    var pos = { x: innerWidth / 2, y: innerHeight / 2 }, tgt = { x: pos.x, y: pos.y };
    window.addEventListener('pointermove', function (e) {
      tgt.x = e.clientX; tgt.y = e.clientY; cur.classList.add('is-on');
    }, { passive: true });
    (function loop() {
      pos.x += (tgt.x - pos.x) * 0.18;
      pos.y += (tgt.y - pos.y) * 0.18;
      cur.style.transform = 'translate(' + pos.x + 'px,' + pos.y + 'px)';
      requestAnimationFrame(loop);
    })();
    $$('a, button, .duo, .rail__item, .slot__btn').forEach(function (el) {
      var txt = el.classList.contains('duo') || el.classList.contains('rail__item') ? 'VER' : '';
      el.addEventListener('pointerenter', function () {
        cur.classList.add('is-big');
        if (label) label.textContent = txt;
      });
      el.addEventListener('pointerleave', function () { cur.classList.remove('is-big'); });
    });
    /* efeito magnético nos CTAs */
    if (motionOn) {
      $$('[data-magnetic]').forEach(function (el) {
        el.addEventListener('pointermove', function (e) {
          var r = el.getBoundingClientRect();
          var dx = (e.clientX - (r.left + r.width / 2)) * 0.25;
          var dy = (e.clientY - (r.top + r.height / 2)) * 0.35;
          el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        });
        el.addEventListener('pointerleave', function () { el.style.transform = ''; });
      });
    }
  });

  /* ------------------------------------------------------------------ 7. menu */
  var menuOpen = false;
  function closeMenu() {
    var menu = $('#menu'), btn = $('#menuBtn');
    if (!menu || !menuOpen) return;
    menuOpen = false;
    btn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
    if (hasGSAP && motionOn) {
      gsap.to(menu, { clipPath: 'inset(0 0 100% 0)', duration: 0.5, ease: 'power3.inOut', onComplete: function () { menu.hidden = true; } });
    } else { menu.hidden = true; }
  }
  safe('menu', function () {
    var menu = $('#menu'), btn = $('#menuBtn');
    if (!menu || !btn) return;
    btn.addEventListener('click', function () {
      if (menuOpen) { closeMenu(); return; }
      menuOpen = true;
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      document.body.classList.add('is-locked');
      if (hasGSAP && motionOn) {
        gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.6, ease: 'power3.inOut' });
        gsap.fromTo($$('.menu__list a'), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.04, delay: 0.16, ease: 'power3.out' });
      } else { menu.style.clipPath = 'inset(0 0 0% 0)'; }
      var first = $('.menu__list a', menu); if (first) first.focus();
    });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  });

  /* ------------------------------------------------------------------ 8. trilho horizontal */
  safe('rail', function () {
    var rail = $('#rail');
    if (!rail) return;
    var step = function () { var it = $('.rail__item', rail); return it ? it.offsetWidth + 28 : 320; };
    $$('[data-rail]').forEach(function (b) {
      b.addEventListener('click', function () {
        rail.scrollBy({ left: b.getAttribute('data-rail') === 'next' ? step() : -step(), behavior: 'smooth' });
      });
    });
    rail.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); rail.scrollBy({ left: step(), behavior: 'smooth' }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); rail.scrollBy({ left: -step(), behavior: 'smooth' }); }
    });
    /* arrastar com inércia nativa do scroller */
    var down = false, startX = 0, startLeft = 0, moved = false;
    rail.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      down = true; moved = false; startX = e.clientX; startLeft = rail.scrollLeft;
      rail.classList.add('is-drag');
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      rail.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false; rail.classList.remove('is-drag');
    });
    rail.addEventListener('click', function (e) { if (moved) e.preventDefault(); }, true);
  });

  /* ------------------------------------------------------------------ 9. mapa dos espaços da camisa */
  safe('slots', function () {
    var map = document.querySelector('.map');
    var items = $$('button[data-pos]');
    if (!map || !items.length) return;
    var pins = $$('.pin', map);
    function light(pos) {
      map.classList.toggle('is-focus', !!pos);
      pins.forEach(function (p) { p.classList.toggle('is-hot', !!pos && p.getAttribute('data-pos') === pos); });
      items.forEach(function (b) { b.classList.toggle('is-hot', !!pos && b.getAttribute('data-pos') === pos); });
    }
    items.forEach(function (b) {
      var pos = b.getAttribute('data-pos');
      ['pointerenter', 'focus'].forEach(function (ev) { b.addEventListener(ev, function () { light(pos); }); });
      ['pointerleave', 'blur'].forEach(function (ev) { b.addEventListener(ev, function () { light(null); }); });
      b.addEventListener('click', function () {
        light(pos);
        if (window.matchMedia('(max-width:1040px)').matches) goTo(map);
      });
    });
  });

  /* ------------------------------------------------------------------ 10. som (opcional) */
  function tone(type) {
    if (!sound.on) return;
    try {
      if (!sound.ctx) sound.ctx = new (window.AudioContext || window.webkitAudioContext)();
      var ctx = sound.ctx, now = ctx.currentTime;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      if (type === 'whistle') {
        o.type = 'triangle'; o.frequency.setValueAtTime(2100, now);
        o.frequency.linearRampToValueAtTime(2500, now + 0.18);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.09, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        o.start(now); o.stop(now + 0.36);
      } else {
        o.type = 'sine'; o.frequency.setValueAtTime(220, now);
        o.frequency.exponentialRampToValueAtTime(70, now + 0.12);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        o.start(now); o.stop(now + 0.18);
      }
    } catch (e) { /* áudio bloqueado: segue sem som */ }
  }
  safe('sound', function () {
    var btn = $('#soundBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      sound.on = !sound.on;
      btn.textContent = 'SOM: ' + (sound.on ? 'ON' : 'OFF');
      btn.setAttribute('aria-pressed', sound.on ? 'true' : 'false');
      if (sound.on) tone('whistle');
    });
    $$('.btn').forEach(function (b) { b.addEventListener('click', function () { tone('kick'); }); });
  });

  /* ------------------------------------------------------------------ 11. motion on/off */
  safe('motion', function () {
    var btn = $('#motionBtn');
    if (!btn) return;
    if (prefersReduced) { btn.textContent = 'MOTION: OFF'; btn.setAttribute('aria-pressed', 'false'); }
    btn.addEventListener('click', function () {
      motionOn = !motionOn;
      root.setAttribute('data-motion', motionOn ? 'on' : 'off');
      btn.textContent = 'MOTION: ' + (motionOn ? 'ON' : 'OFF');
      btn.setAttribute('aria-pressed', motionOn ? 'true' : 'false');
      if (!motionOn) {
        if (window.LECHero) LECHero.stop();
        if (hasGSAP) {
          ScrollTrigger.getAll().forEach(function (st) { st.kill(false); });
          gsap.set('[data-fade], [data-split] .l', { clearProps: 'all' });
          $$('.meter i').forEach(function (b) { b.style.transform = 'scaleX(1)'; });
          $$('.counter').forEach(function (el) {
            var t = parseFloat(el.getAttribute('data-count'));
            var d = parseInt(el.getAttribute('data-dec') || '0', 10);
            if (!isNaN(t)) el.textContent = t.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
          });
        }
      } else {
        window.location.reload();
      }
    });
  });

  /* ------------------------------------------------------------------ 12. formulário */
  safe('form', function () {
    var form = $('#form'), hint = $('#formHint');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nome = $('#f-nome').value.trim();
      var empresa = $('#f-empresa').value.trim();
      var email = $('#f-email').value.trim();
      var msg = $('#f-msg').value.trim();
      if (!nome || !email) {
        hint.textContent = 'Preencha ao menos nome e e-mail para montar a mensagem.';
        (!nome ? $('#f-nome') : $('#f-email')).focus();
        return;
      }
      var corpo = 'Nome: ' + nome + '\nEmpresa: ' + (empresa || '—') + '\nE-mail: ' + email + '\n\n' + (msg || 'Gostaria de conversar sobre a proposta da SKOKKA para a temporada 2027.');
      var href = 'mailto:comunicacao@luverdense.com.br?subject=' +
        encodeURIComponent('Proposta SKOKKA 2027 — ' + (empresa || nome)) + '&body=' + encodeURIComponent(corpo);
      hint.textContent = '';
      var a = document.createElement('a');
      a.href = href; a.textContent = 'Abrir no meu e-mail'; a.className = 'form__link';
      var copy = document.createElement('button');
      copy.type = 'button'; copy.textContent = 'Copiar mensagem'; copy.className = 'btn-ghost mono';
      copy.style.marginLeft = '12px';
      copy.addEventListener('click', function () {
        try {
          navigator.clipboard.writeText('Para: comunicacao@luverdense.com.br\n\n' + corpo).then(
            function () { copy.textContent = 'Copiado'; },
            function () { copy.textContent = 'Copie manualmente abaixo'; }
          );
        } catch (err) { copy.textContent = 'Copie manualmente abaixo'; }
      });
      hint.appendChild(a); hint.appendChild(copy);
      var pre = document.createElement('p');
      pre.style.cssText = 'margin-top:10px;white-space:pre-wrap;color:var(--mute);font-size:14px';
      pre.textContent = 'Para: comunicacao@luverdense.com.br\n\n' + corpo;
      hint.appendChild(pre);
    });
  });

  /* ------------------------------------------------------------------ 13. easter egg: gol */
  safe('goal', function () {
    var crest = $('#crestEgg'), cv = $('#goalCanvas'), word = $('#goalWord');
    if (!crest || !cv) return;
    var ctx = cv.getContext('2d'), parts = [], raf = null;
    function resize() { cv.width = innerWidth; cv.height = innerHeight; }
    resize(); window.addEventListener('resize', resize);
    function burst() {
      var colors = ['#8ebe21', '#3caa36', '#2a7832', '#ffffff', '#cfe88c'];
      parts = [];
      for (var i = 0; i < 160; i++) {
        parts.push({
          x: innerWidth / 2, y: innerHeight / 2,
          vx: (Math.random() - 0.5) * 22, vy: (Math.random() - 0.9) * 20,
          r: 3 + Math.random() * 7, c: colors[(Math.random() * colors.length) | 0],
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, life: 1
        });
      }
      cv.classList.add('is-on');
      if (word) { word.classList.remove('is-on'); void word.offsetWidth; word.classList.add('is-on'); }
      tone('whistle');
      if (!raf) raf = requestAnimationFrame(step);
    }
    function step() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      var alive = 0;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.life <= 0) continue;
        alive++;
        p.vy += 0.46; p.vx *= 0.995;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.009;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.6);
        ctx.restore();
      }
      if (alive > 0) { raf = requestAnimationFrame(step); }
      else { raf = null; cv.classList.remove('is-on'); ctx.clearRect(0, 0, cv.width, cv.height); }
    }
    crest.addEventListener('click', function (e) { e.preventDefault(); if (motionOn) burst(); });
  });

  /* ------------------------------------------------------------------ 13b. topbar */
  safe('topbar', function () {
    var bar = document.querySelector('.topbar');
    if (!bar) return;
    var on = false;
    function check() {
      var should = window.scrollY > 40;
      if (should !== on) { on = should; bar.classList.toggle('is-stuck', on); }
    }
    window.addEventListener('scroll', check, { passive: true });
    if (lenis) lenis.on('scroll', check);
    check();
  });

  /* ------------------------------------------------------------------ 14. hero WebGL */
  safe('hero', function () {
    if (!motionOn || !window.LECHero) return;
    LECHero.start(document.getElementById('heroGl'));
  });

  /* refresh depois que as fontes carregarem (altura das linhas muda) */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (hasGSAP) ScrollTrigger.refresh(); });
  }
})();
