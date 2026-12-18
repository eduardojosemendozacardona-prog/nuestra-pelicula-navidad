/* ==========================================================================
   Nuestra Película — Core Config, Pricing, Countdown, Player & Quiz Engine
   EDITA SOLO `CONFIG` ABAJO para poner tu número real de WhatsApp y link Wompi/Bold.
   ========================================================================== */

const CONFIG = {
  brandName: 'Nuestra Película',
  whatsappNumber: '573000000000', // <-- REEMPLAZA con tu número real sin + ni espacios (ej: 573101234567)
  paymentLink: '', // <-- OPCIONAL: pega aquí tu link de Wompi / Bold / MercadoPago si lo activas
  deadlineIso: '2026-12-22T23:59:59-05:00',
  dailySlotsLeft: 6,
  prices: {
    COP: {
      symbol: '$',
      code: 'COP',
      base: { '130': 89000, '200': 129000, '300': 139000 },
      extraPerson: 15000,
      upsells: {
        carta: 29000,
        cancion: 49000,
        pdf: 39000,
        express: 45000,
      },
      format: (n) => `$${Math.round(n).toLocaleString('es-CO')} COP`,
    },
    USD: {
      symbol: '$',
      code: 'USD',
      base: { '130': 39, '200': 54, '300': 59 },
      extraPerson: 6,
      upsells: {
        carta: 12,
        cancion: 22,
        pdf: 16,
        express: 18,
      },
      format: (n) => `$${n} USD`,
    },
  },
  tierLabels: {
    '130': '1:30 min — Corto Esencial',
    '200': '2:00 min — Historia Extendida',
    '300': '3:00 min — Película Completa (Más elegido)',
  },
  upsellLabels: {
    carta: 'Carta personal leída al final',
    cancion: 'Canción original en los créditos (MP3)',
    pdf: 'Cuento ilustrado en PDF para imprimir',
    express: 'Entrega Express 4 horas (último minuto)',
  },
};

/* ---------- Currency State ---------- */
function getCurrency() {
  return localStorage.getItem('np_currency') === 'USD' ? 'USD' : 'COP';
}

function setCurrency(curr) {
  localStorage.setItem('np_currency', curr);
  applyCurrencyUI();
}

function formatMoney(amount, curr = getCurrency()) {
  return CONFIG.prices[curr].format(amount);
}

function applyCurrencyUI() {
  const curr = getCurrency();
  const p = CONFIG.prices[curr];

  document.querySelectorAll('[data-currency-btn]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.currencyBtn === curr ? 'true' : 'false');
  });

  document.querySelectorAll('[data-price-tier]').forEach((el) => {
    const key = el.dataset.priceTier;
    el.textContent = p.format(p.base[key]);
  });

  document.querySelectorAll('[data-price-upsell]').forEach((el) => {
    const key = el.dataset.priceUpsell;
    el.textContent = `+${p.format(p.upsells[key])}`;
  });

  document.querySelectorAll('[data-price-extra-person]').forEach((el) => {
    el.textContent = `+${p.format(p.extraPerson)}`;
  });

  document.querySelectorAll('[data-price-delta-300]').forEach((el) => {
    const delta = p.base['300'] - p.base['200'];
    el.textContent = `¡Solo ${p.format(delta)} más por 1 min extra! →`;
  });

  if (typeof window.refreshQuizSummary === 'function') {
    window.refreshQuizSummary();
  }
}

/* ---------- Countdown to Dec 22, 23:59 COT ---------- */
function startCountdown() {
  const els = document.querySelectorAll('[data-countdown]');
  if (!els.length) return;
  const target = new Date(CONFIG.deadlineIso).getTime();

  function tick() {
    const diff = target - Date.now();
    let label = 'Cupos Express activos hasta el 24 dic';
    if (diff > 0) {
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      label = d > 0 ? `Cierre: ${d}d ${h}h ${m}m` : `Cierre: ${h}h ${m}m`;
    }
    els.forEach((el) => { el.textContent = label; });
  }
  tick();
  setInterval(tick, 30000);
}

/* ---------- Interactive Cinema Storyboard Player (index.html) ---------- */
function initCinemaPlayer() {
  const frame = document.getElementById('cinema-player');
  if (!frame) return;

  const slides = Array.from(frame.querySelectorAll('.cinema-slide'));
  const dots = Array.from(document.querySelectorAll('.scene-dot'));
  const subtitleEl = document.getElementById('cinema-subtitle');
  const progressFill = document.getElementById('cinema-progress-fill');
  const playBtn = document.getElementById('cinema-play-btn');
  const audioBtn = document.getElementById('cinema-audio-btn');

  const captions = [
    '“Todo empezó con una sonrisa tímida bajo las luces de diciembre...”',
    '“Y aunque pasaron los años, aprendimos que el mejor hogar es abrazarnos.”',
    '“Porque mamá merece una película que le recuerde cuánto la amamos.”',
    '“Un regalo para ver juntos en el televisor... y recordar toda la vida.”',
  ];

  let idx = 0;
  let playing = true;
  let elapsed = 0;
  const duration = 5500;
  let audioCtx = null;
  let musicOn = false;
  let chimeTimer = null;

  function renderSlide(newIdx) {
    idx = (newIdx + slides.length) % slides.length;
    slides.forEach((s, i) => {
      const active = i === idx;
      s.classList.toggle('is-active', active);
      s.classList.toggle('is-playing', active && playing);
    });
    dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
    if (subtitleEl) subtitleEl.textContent = captions[idx] || '';
    elapsed = 0;
    if (progressFill) progressFill.style.width = '0%';
  }

  function playSoftChime() {
    if (!musicOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = [523.25, 659.25, 783.99, 659.25];
      const now = audioCtx.currentTime;
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now + i * 0.55);
        gain.gain.exponentialRampToValueAtTime(0.035, now + i * 0.55 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.55 + 1.4);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.55);
        osc.stop(now + i * 0.55 + 1.5);
      });
    } catch (_) {}
  }

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => renderSlide(i));
  });

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      playing = !playing;
      playBtn.textContent = playing ? 'Pausar' : 'Reproducir';
      slides[idx].classList.toggle('is-playing', playing);
    });
  }

  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      musicOn = !musicOn;
      audioBtn.textContent = musicOn ? 'Música: ON' : 'Música: OFF';
      if (musicOn) {
        playSoftChime();
        chimeTimer = setInterval(playSoftChime, 4800);
      } else if (chimeTimer) {
        clearInterval(chimeTimer);
        chimeTimer = null;
      }
    });
  }

  renderSlide(0);
  setInterval(() => {
    if (!playing) return;
    elapsed += 250;
    if (progressFill) progressFill.style.width = `${Math.min(100, (elapsed / duration) * 100)}%`;
    if (elapsed >= duration) renderSlide(idx + 1);
  }, 250);
}

/* ---------- 1-Tap Auto-Advance Quiz Engine (crear.html) ---------- */
function initQuiz() {
  const root = document.getElementById('quiz-root');
  if (!root) return;

  const params = new URLSearchParams(window.location.search);
  const initialTier = ['130', '200', '300'].includes(params.get('plan')) ? params.get('plan') : '300';
  const initialFor = params.get('para') || '';

  const state = {
    step: 0,
    recipient: initialFor,
    occasion: '',
    durationLabel: '',
    whereMet: '',
    memory: '',
    protagonists: '',
    tier: initialTier,
    extraPeople: 0,
    upsells: { carta: false, cancion: false, pdf: false, express: false },
    posterTitle: '',
    dedication: '',
    buyerName: '',
  };

  if (initialFor) state.step = 1;

  const totalSteps = 8;

  const recipientOptions = [
    { val: 'Mi pareja', sub: 'Novio/a, esposo/a o prometido/a', img: 'assets/scene-couple.jpg' },
    { val: 'Mi mamá', sub: 'La reina de la casa', img: 'assets/scene-family.jpg' },
    { val: 'Mis papás', sub: 'Su historia de vida juntos', img: 'assets/older-couple-lights.jpg' },
    { val: 'Mis hijos / familia', sub: 'Un recuerdo mágico en casa', img: 'assets/kids-magic.jpg' },
    { val: 'Mis abuelos', sub: 'Para emocionar a toda la mesa', img: 'assets/older-couple-lights.jpg' },
    { val: 'Mejor amigo/a', sub: 'Aventuras y chistes internos', img: 'assets/scene-couple.jpg' },
  ];

  const occasionOptions = [
    { val: 'Navidad (24 de dic)', sub: 'Para ver en el TV en Nochebuena' },
    { val: 'Año Nuevo 2026', sub: 'Resumen emotivo de todo el año' },
    { val: 'Aniversario', sub: 'Celebrar su historia juntos' },
    { val: 'Cumpleaños', sub: 'El regalo que nadie más dará' },
    { val: 'Declaración de amor', sub: 'Pedir perdón o dar el sí' },
    { val: 'Solo porque sí', sub: 'Recordarle cuánto importa' },
  ];

  const timeOptions = [
    { val: 'Menos de 1 año', sub: 'Primeros recuerdos y chispa' },
    { val: '1 a 5 años', sub: 'Viajes, risas y aprendizaje' },
    { val: '5 a 15 años', sub: 'Hogar, retos y metas cumplidas' },
    { val: 'Más de 15 años / Toda la vida', sub: 'Legado familiar inolvidable' },
  ];

  function choosePreviewImage() {
    if (state.recipient.includes('mamá') || state.recipient.includes('papá') || state.recipient.includes('abuelo')) {
      return state.recipient.includes('mamá') ? 'assets/scene-family.jpg' : 'assets/older-couple-lights.jpg';
    }
    if (state.recipient.includes('hijo')) return 'assets/kids-magic.jpg';
    return 'assets/scene-couple.jpg';
  }

  function calcTotal(curr = getCurrency()) {
    const p = CONFIG.prices[curr];
    let total = p.base[state.tier] + state.extraPeople * p.extraPerson;
    Object.keys(state.upsells).forEach((k) => {
      if (state.upsells[k]) total += p.upsells[k];
    });
    return total;
  }

  function buildWhatsAppUrl() {
    const curr = getCurrency();
    const selectedUpsells = Object.keys(state.upsells)
      .filter((k) => state.upsells[k])
      .map((k) => `• ${CONFIG.upsellLabels[k]} (+${formatMoney(CONFIG.prices[curr].upsells[k], curr)})`)
      .join('\n');

    const msg = [
      `Hola! Quiero encargar mi película personalizada en ${CONFIG.brandName}:`,
      ``,
      `*Para:* ${state.recipient || 'No especificado'}`,
      `*Ocasión:* ${state.occasion || 'Navidad'}`,
      `*Tiempo juntos:* ${state.durationLabel || 'No especificado'}`,
      `*Protagonistas:* ${state.protagonists || '2 personas'} (+${state.extraPeople} persona extra)`,
      `*Título del póster:* ${state.posterTitle || 'Nuestra Historia'}`,
      `*Cómo empezó / detalle:* ${state.whereMet || 'Por enviar'}`,
      `*Recuerdo clave:* ${state.memory || 'Por enviar'}`,
      `*Dedicatoria final:* ${state.dedication || 'Por definir'}`,
      ``,
      `*Plan:* ${CONFIG.tierLabels[state.tier]} (${formatMoney(CONFIG.prices[curr].base[state.tier], curr)})`,
      selectedUpsells ? `*Extras:*\n${selectedUpsells}` : `*Extras:* Ninguno`,
      `*Total estimado:* ${formatMoney(calcTotal(curr), curr)}`,
      ``,
      `Mi nombre es ${state.buyerName || '[Tu nombre]'}. ¿Confirmas cupo para empezar con el 50% y enviarte las fotos?`,
    ].join('\n');

    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
  }

  window.refreshQuizSummary = () => {
    if (state.step === 6 || state.step === 7) render();
  };

  function renderProgress() {
    const pct = Math.round(((state.step + 1) / totalSteps) * 100);
    return `
      <div class="quiz-top">
        ${state.step > 0 ? `<button type="button" class="quiz-back" id="quiz-back-btn">← Atrás</button>` : `<span>Vista previa sin tarjeta</span>`}
        <span>Paso ${state.step + 1} de ${totalSteps} · ${pct}%</span>
      </div>
      <div class="quiz-progress"><div class="quiz-progress-bar" style="width:${pct}%"></div></div>
    `;
  }

  function render() {
    let html = renderProgress();

    if (state.step === 0) {
      html += `
        <h1 class="quiz-title">¿A quién le quieres regalar esta película?</h1>
        <p class="quiz-sub">Un toque y avanzamos. Tardas menos de 2 minutos y ves tu póster de prueba antes de pagar.</p>
        <div class="option-grid">
          ${recipientOptions.map((o) => `
            <button type="button" class="option-card ${state.recipient === o.val ? 'is-selected' : ''}" data-pick-recipient="${o.val}">
              <div><strong>${o.val}</strong><span>${o.sub}</span></div>
              <span class="option-arrow">›</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (state.step === 1) {
      html += `
        <h1 class="quiz-title">¿Cuál es la ocasión?</h1>
        <p class="quiz-sub">Adaptamos la ambientación, la música y el cierre de tu guion a este momento.</p>
        <div class="option-grid">
          ${occasionOptions.map((o) => `
            <button type="button" class="option-card ${state.occasion === o.val ? 'is-selected' : ''}" data-pick-occasion="${o.val}">
              <div><strong>${o.val}</strong><span>${o.sub}</span></div>
              <span class="option-arrow">›</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (state.step === 2) {
      html += `
        <h1 class="quiz-title">¿Cuánto tiempo llevan de historia?</h1>
        <p class="quiz-sub">Nos ayuda a definir el ritmo narrativo del cuento.</p>
        <div class="option-grid is-single">
          ${timeOptions.map((o) => `
            <button type="button" class="option-card ${state.durationLabel === o.val ? 'is-selected' : ''}" data-pick-time="${o.val}">
              <div><strong>${o.val}</strong><span>${o.sub}</span></div>
              <span class="option-arrow">›</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (state.step === 3) {
      html += `
        <h1 class="quiz-title">Cuéntanos la chispa de su historia</h1>
        <p class="quiz-sub">No hace falta redactar bonito: una frase tuya se convierte en una escena mágica.</p>
        <div class="field-group">
          <label for="f-protagonists">Nombres de los protagonistas (y mascotas gratis)</label>
          <input id="f-protagonists" class="field-input" type="text" placeholder="Ej: Laura, Mateo y nuestro perro Milo" value="${escapeHtml(state.protagonists)}" />
        </div>
        <div class="field-group">
          <label for="f-where">¿Cómo empezó todo o qué los hace únicos?</label>
          <textarea id="f-where" class="field-textarea" placeholder="Ej: Nos conocimos en una fila de café, él derramó el tinto y no paramos de reír...">${escapeHtml(state.whereMet)}</textarea>
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Siguiente →</button>
        </div>
      `;
    } else if (state.step === 4) {
      html += `
        <h1 class="quiz-title">Un recuerdo que siempre los hace reír o llorar</h1>
        <p class="quiz-sub">Ese detalle íntimo es lo que hace que al verlo en el TV se les ponga la piel de gallina.</p>
        <div class="field-group">
          <label for="f-memory">Anécdota o recuerdo favorito</label>
          <textarea id="f-memory" class="field-textarea" placeholder="Ej: Los domingos bailando en la cocina, el viaje a la costa, o lo mucho que lucha mamá por todos...">${escapeHtml(state.memory)}</textarea>
        </div>
        <div class="field-group">
          <label for="f-title">Título para el póster de la película</label>
          <input id="f-title" class="field-input" type="text" placeholder="Ej: Laura & Mateo: Nuestra Navidad" value="${escapeHtml(state.posterTitle)}" />
        </div>
        <div class="field-group">
          <label for="f-dedication">Dedicatoria final (aparecerá al terminar el corto)</label>
          <input id="f-dedication" class="field-input" type="text" placeholder="Ej: Para ti, con todo mi amor — Tu esposo" value="${escapeHtml(state.dedication)}" />
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Ver mi póster de muestra →</button>
        </div>
      `;
    } else if (state.step === 5) {
      const displayTitle = state.posterTitle || (state.protagonists ? `La Historia de ${state.protagonists}` : 'Nuestra Historia de Navidad');
      html += `
        <h1 class="quiz-title">Así se verá la portada de su película</h1>
        <p class="quiz-sub">Ejemplo visual ilustrativo con tus datos. <strong>Tus fotos reales</strong> las envías por WhatsApp solo cuando quieras reservar tu cupo (las borramos 48h después de entregar).</p>
        <div class="poster-preview">
          <img src="${choosePreviewImage()}" alt="Vista previa del póster de película personalizada" loading="eager" />
          <div class="poster-overlay">
            <div class="poster-top">Una película original · ${escapeHtml(state.occasion || 'Navidad')}</div>
            <div>
              <p class="poster-title">${escapeHtml(displayTitle)}</p>
              <p class="poster-sub">Incluye tu dedicatoria personalizada al final de la película</p>
            </div>
          </div>
          <div class="poster-watermark"><span>VISTA PREVIA</span></div>
        </div>
        <div class="privacy-note">
          Privacidad garantizada: las fotos de tu familia o niños se eliminan 48 horas después de entregarte el video final. No publicamos nada sin tu permiso.
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Elegir duración y extras →</button>
        </div>
      `;
    } else if (state.step === 6) {
      const curr = getCurrency();
      const p = CONFIG.prices[curr];
      html += `
        <h1 class="quiz-title">Elige la duración y personaliza tu entrega</h1>
        <p class="quiz-sub">Pago único, sin suscripciones. Incluye 2 personas + mascotas gratis y 1 ajuste de personajes sin costo.</p>
        <div class="option-grid is-single" style="margin-bottom:18px;">
          ${['130', '200', '300'].map((k) => `
            <button type="button" class="option-card ${state.tier === k ? 'is-selected' : ''}" data-pick-tier="${k}">
              <div>
                <strong>${CONFIG.tierLabels[k]}</strong>
                <span>${k === '300' ? 'El favorito: solo un poquito más por 1 minuto entero extra' : k === '200' ? 'Ideal para 8 a 10 recuerdos ilustrados' : 'Perfecto para un mensaje corto y directo'}</span>
              </div>
              <strong style="color:var(--crimson); white-space:nowrap;">${formatMoney(p.base[k], curr)}</strong>
            </button>
          `).join('')}
        </div>

        <div class="field-group">
          <label for="f-extra-people">Personas adicionales (más de 2): +${formatMoney(p.extraPerson, curr)} c/u</label>
          <select id="f-extra-people" class="field-input">
            ${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${state.extraPeople === n ? 'selected' : ''}>${n} persona(s) extra</option>`).join('')}
          </select>
        </div>

        <p style="font-weight:700; font-size:14px; margin:16px 0 8px;">Extras opcionales (muy recomendados):</p>
        <div class="option-grid is-single">
          ${Object.keys(CONFIG.upsellLabels).map((k) => `
            <button type="button" class="option-card ${state.upsells[k] ? 'is-selected' : ''}" data-toggle-upsell="${k}">
              <div><strong>${CONFIG.upsellLabels[k]}</strong><span>${state.upsells[k] ? 'Agregado ✓' : 'Toca para agregar'}</span></div>
              <strong style="color:var(--crimson); white-space:nowrap;">+${formatMoney(p.upsells[k], curr)}</strong>
            </button>
          `).join('')}
        </div>

        <div class="summary-box">
          <div class="summary-line"><span>Total estimado (${curr})</span><span>${formatMoney(calcTotal(curr), curr)}</span></div>
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Confirmar resumen →</button>
        </div>
      `;
    } else {
      const curr = getCurrency();
      const p = CONFIG.prices[curr];
      const waUrl = buildWhatsAppUrl();
      const half = curr === 'COP' ? Math.round(calcTotal(curr) / 2) : (calcTotal(curr) / 2).toFixed(0);
      html += `
        <h1 class="quiz-title">¡Todo listo para crear tu película!</h1>
        <p class="quiz-sub">Reserva tu cupo enviando este resumen por WhatsApp. Solo pedimos el <strong>50% para iniciar</strong> (${formatMoney(half, curr)}) y el otro 50% cuando apruebes el guion y la muestra con marca de agua.</p>
        <div class="field-group">
          <label for="f-buyer">Tu nombre</label>
          <input id="f-buyer" class="field-input" type="text" placeholder="Ej: Carlos Gómez" value="${escapeHtml(state.buyerName)}" />
        </div>
        <div class="summary-box" id="quiz-summary-copy">
          <div class="summary-line"><span>Para</span><strong>${escapeHtml(state.recipient || 'No especificado')}</strong></div>
          <div class="summary-line"><span>Ocasión</span><strong>${escapeHtml(state.occasion || 'Navidad')}</strong></div>
          <div class="summary-line"><span>Plan</span><strong>${CONFIG.tierLabels[state.tier]}</strong></div>
          <div class="summary-line"><span>Personas extra</span><strong>${state.extraPeople}</strong></div>
          ${Object.keys(state.upsells).filter((k) => state.upsells[k]).map((k) => `
            <div class="summary-line"><span>${CONFIG.upsellLabels[k]}</span><strong>+${formatMoney(p.upsells[k], curr)}</strong></div>
          `).join('')}
          <div class="summary-line"><span>Total</span><span>${formatMoney(calcTotal(curr), curr)}</span></div>
        </div>
        <div class="quiz-footer-actions">
          <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-lg" id="wa-submit-btn">Enviar pedido por WhatsApp →</a>
          <button type="button" class="btn btn-secondary btn-lg" id="copy-order-btn">Copiar resumen</button>
          ${CONFIG.paymentLink ? `<a href="${CONFIG.paymentLink}" target="_blank" rel="noopener" class="btn btn-secondary btn-lg">Pagar con tarjeta / PSE</a>` : ''}
        </div>
        <div class="privacy-note">
          <strong>Pagos en Colombia y desde el exterior:</strong> Nequi, Daviplata, Bancolombia, QR Bre-B, PSE y <strong>Link de pago Bold en COP o USD</strong> (acepta tarjetas internacionales desde EE. UU., España y más). También PayPal como respaldo.
        </div>
      `;
    }

    root.innerHTML = html;
    if (document.activeElement && root.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    bindEvents();
  }

  function saveTextFields() {
    const map = {
      'f-protagonists': 'protagonists',
      'f-where': 'whereMet',
      'f-memory': 'memory',
      'f-title': 'posterTitle',
      'f-dedication': 'dedication',
      'f-buyer': 'buyerName',
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) state[map[id]] = el.value.trim();
    });
    const extraEl = document.getElementById('f-extra-people');
    if (extraEl) state.extraPeople = parseInt(extraEl.value, 10) || 0;
  }

  function bindEvents() {
    const back = document.getElementById('quiz-back-btn');
    if (back) back.addEventListener('click', () => { saveTextFields(); state.step = Math.max(0, state.step - 1); render(); });

    const next = document.getElementById('quiz-next-btn');
    if (next) next.addEventListener('click', () => { saveTextFields(); state.step = Math.min(totalSteps - 1, state.step + 1); render(); });

    root.querySelectorAll('[data-pick-recipient]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.recipient = btn.dataset.pickRecipient;
        state.step = 1;
        render();
      });
    });

    root.querySelectorAll('[data-pick-occasion]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.occasion = btn.dataset.pickOccasion;
        state.step = 2;
        render();
      });
    });

    root.querySelectorAll('[data-pick-time]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.durationLabel = btn.dataset.pickTime;
        state.step = 3;
        render();
      });
    });

    root.querySelectorAll('[data-pick-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveTextFields();
        state.tier = btn.dataset.pickTier;
        render();
      });
    });

    root.querySelectorAll('[data-toggle-upsell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveTextFields();
        const k = btn.dataset.toggleUpsell;
        state.upsells[k] = !state.upsells[k];
        render();
      });
    });

    const extraEl = document.getElementById('f-extra-people');
    if (extraEl) extraEl.addEventListener('change', () => { state.extraPeople = parseInt(extraEl.value, 10) || 0; render(); });

    const buyerEl = document.getElementById('f-buyer');
    const waBtn = document.getElementById('wa-submit-btn');
    if (buyerEl && waBtn) {
      buyerEl.addEventListener('input', () => {
        state.buyerName = buyerEl.value.trim();
        waBtn.href = buildWhatsAppUrl();
      });
    }

    const copyOrderBtn = document.getElementById('copy-order-btn');
    if (copyOrderBtn) {
      copyOrderBtn.addEventListener('click', () => {
        const waHref = buildWhatsAppUrl();
        const textPart = decodeURIComponent((waHref.split('text=')[1] || ''));
        navigator.clipboard?.writeText(textPart).then(() => {
          copyOrderBtn.textContent = '¡Resumen copiado!';
          setTimeout(() => { copyOrderBtn.textContent = 'Copiar resumen'; }, 1800);
        });
      });
    }
  }

  render();
}

/* ---------- Copy-to-Clipboard for Ad Studio (anuncios.html) ---------- */
function initCopyButtons() {
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      navigator.clipboard?.writeText(target.textContent.trim()).then(() => {
        const prev = btn.textContent;
        btn.textContent = '¡Copiado!';
        setTimeout(() => { btn.textContent = prev; }, 1600);
      });
    });
  });
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-currency-btn]').forEach((btn) => {
    btn.addEventListener('click', () => setCurrency(btn.dataset.currencyBtn));
  });
  applyCurrencyUI();
  startCountdown();
  initCinemaPlayer();
  initQuiz();
  initCopyButtons();
});
