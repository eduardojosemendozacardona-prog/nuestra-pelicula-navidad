/* ==========================================================================
   Nuestra Película — Core Config, Pricing, Countdown, Player & Quiz Engine
   EDITA SOLO `CONFIG` ABAJO para poner tu número real de WhatsApp y link Bold/Wompi.
   ========================================================================== */

const CONFIG = {
  brandName: 'Nuestra Película',
  whatsappNumber: '573148641874', // WhatsApp real de Colombia (+57 314 864 1874)
  sheetWebhookUrl: '', // <-- OPCIONAL: pega aquí la URL /exec de Apps Script para guardar privado en Google Sheets
  paymentLink: '', // <-- OPCIONAL: pega aquí tu link de Bold / Wompi si lo activas
  standardCutoffIso: '2026-12-22T23:59:59-05:00',
  christmasEveIso: '2026-12-24T16:00:00-05:00',
  dailySlotsLeft: 6,
  prices: {
    COP: {
      code: 'COP',
      base: { '130': 89000, '200': 119000, '300': 139000 },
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
      code: 'USD',
      base: { '130': 39, '200': 54, '300': 59 },
      extraPerson: 6,
      upsells: {
        carta: 12,
        cancion: 22,
        pdf: 16,
        express: 18,
      },
      format: (n) => {
        const rounded = Math.round(n * 100) / 100;
        const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
        return `$${text} USD`;
      },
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

/* ---------- Safe Storage & Clipboard Helpers ---------- */
let memoryCurrency = 'COP';

function safeStorageGet(store, key) {
  try {
    return store.getItem(key);
  } catch (_) {
    return null;
  }
}

function safeStorageSet(store, key, val) {
  try {
    store.setItem(key, val);
  } catch (_) {}
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {}
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

function isRealWhatsAppConfigured() {
  const digits = String(CONFIG.whatsappNumber || '').replace(/\D/g, '');
  return digits.length >= 10 && digits !== '573000000000';
}

/* ---------- Currency State ---------- */
function getCurrency() {
  const saved = safeStorageGet(window.localStorage, 'np_currency');
  if (saved === 'USD' || saved === 'COP') return saved;
  return memoryCurrency;
}

function setCurrency(curr) {
  memoryCurrency = curr === 'USD' ? 'USD' : 'COP';
  safeStorageSet(window.localStorage, 'np_currency', memoryCurrency);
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

  if (typeof window.refreshQuizCurrency === 'function') {
    window.refreshQuizCurrency();
  }
}

/* ---------- 3-Phase Holiday Urgency Bar ---------- */
function startCountdown() {
  const msgEls = document.querySelectorAll('[data-urgency-message]');
  const chipEls = document.querySelectorAll('[data-countdown]');
  if (!msgEls.length && !chipEls.length) return;

  const standardCutoff = new Date(CONFIG.standardCutoffIso).getTime();
  const xmasEve = new Date(CONFIG.christmasEveIso).getTime();

  function tick() {
    const now = Date.now();
    let msgHtml = 'Pide hasta el <strong>22 de diciembre</strong> y recíbela lista para el 24';
    let chipText = 'Entrega en 24h';

    if (now < standardCutoff) {
      const diff = standardCutoff - now;
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      chipText = d > 0 ? `Cierre: ${d}d ${h}h ${m}m` : `Cierre: ${h}h ${m}m`;
    } else if (now <= xmasEve) {
      msgHtml = '¡Últimos cupos de Navidad! Pide con <strong>Entrega Express (4h)</strong>';
      chipText = 'Express activo hoy';
    } else {
      msgHtml = 'Edición <strong>Fin de Año 2026 / Bienvenido 2027</strong> · Aniversarios y cumpleaños';
      chipText = 'Entrega en 24h';
    }

    msgEls.forEach((el) => { el.innerHTML = msgHtml; });
    chipEls.forEach((el) => { el.textContent = chipText; });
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

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let idx = 0;
  let playing = !prefersReduced;
  let elapsed = 0;
  const duration = 5500;
  let audioCtx = null;
  let musicOn = false;
  let chimeTimer = null;

  function syncButtons() {
    if (playBtn) {
      playBtn.textContent = playing ? 'Pausar' : 'Reproducir';
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }
    if (audioBtn) {
      audioBtn.textContent = musicOn ? 'Música: ON' : 'Música: OFF';
      audioBtn.setAttribute('aria-pressed', musicOn ? 'true' : 'false');
    }
  }

  function renderSlide(newIdx) {
    idx = (newIdx + slides.length) % slides.length;
    slides.forEach((s, i) => {
      const active = i === idx;
      s.classList.toggle('is-active', active);
      s.classList.toggle('is-playing', active && playing);
    });
    dots.forEach((d, i) => {
      const active = i === idx;
      d.classList.toggle('is-active', active);
      d.setAttribute('aria-selected', active ? 'true' : 'false');
    });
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
      syncButtons();
      slides[idx].classList.toggle('is-playing', playing);
    });
  }

  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      musicOn = !musicOn;
      syncButtons();
      if (musicOn) {
        playSoftChime();
        chimeTimer = setInterval(playSoftChime, 4800);
      } else if (chimeTimer) {
        clearInterval(chimeTimer);
        chimeTimer = null;
      }
    });
  }

  syncButtons();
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

  const STORAGE_KEY = 'np_quiz_state_v1';
  const params = new URLSearchParams(window.location.search);
  const urlTier = ['130', '200', '300'].includes(params.get('plan')) ? params.get('plan') : null;
  const urlFor = params.get('para') || null;

  let localPhotoDataUrl = '';

  const defaultState = {
    step: 0,
    recipient: '',
    occasion: '',
    durationLabel: '',
    whereMet: '',
    memory: '',
    protagonists: '',
    tier: '300',
    extraPeople: 0,
    upsells: { carta: false, cancion: false, pdf: false, express: false },
    posterTitle: '',
    dedication: '',
    buyerName: '',
  };

  let state = { ...defaultState };
  try {
    const raw = safeStorageGet(window.sessionStorage, STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = {
        ...defaultState,
        ...parsed,
        upsells: { ...defaultState.upsells, ...(parsed.upsells || {}) },
      };
    }
  } catch (_) {}

  if (urlTier) state.tier = urlTier;
  if (urlFor) {
    state.recipient = urlFor;
    if (state.step === 0) state.step = 1;
  }

  const totalSteps = 8;

  function saveState() {
    safeStorageSet(window.sessionStorage, STORAGE_KEY, JSON.stringify(state));
  }

  function goToStep(nextStep, pushHistory = true) {
    const clamped = Math.max(0, Math.min(totalSteps - 1, nextStep));
    state.step = clamped;
    saveState();
    if (pushHistory) {
      try {
        window.history.pushState({ step: clamped }, '', `#paso-${clamped + 1}`);
      } catch (_) {}
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  try {
    window.history.replaceState({ step: state.step }, '', `#paso-${state.step + 1}`);
  } catch (_) {}

  window.addEventListener('popstate', (e) => {
    if (e.state && typeof e.state.step === 'number') {
      state.step = Math.max(0, Math.min(totalSteps - 1, e.state.step));
      saveState();
      render();
    }
  });

  function isFamilyRecipient() {
    return /mamá|papá|abuelo/i.test(state.recipient || '');
  }

  function isKidsRecipient() {
    return /hijo/i.test(state.recipient || '');
  }

  const recipientOptions = [
    { val: 'Mi pareja', sub: 'Novio/a, esposo/a o prometido/a' },
    { val: 'Mi mamá', sub: 'La reina de la casa' },
    { val: 'Mis papás', sub: 'Su historia de vida juntos' },
    { val: 'Mis hijos / familia', sub: 'Un recuerdo mágico en casa' },
    { val: 'Mis abuelos', sub: 'Para emocionar a toda la mesa' },
    { val: 'Mejor amigo/a', sub: 'Aventuras y chistes internos' },
  ];

  const occasionOptions = [
    { val: 'Navidad (24 de dic)', sub: 'Para ver en el TV en Nochebuena' },
    { val: 'Fin de Año 2026 / Bienvenido 2027', sub: 'Resumen emotivo de todo el año' },
    { val: 'Aniversario', sub: 'Celebrar su historia juntos' },
    { val: 'Cumpleaños', sub: 'El regalo que nadie más dará' },
    { val: 'Declaración de amor', sub: 'Pedir perdón o dar el sí' },
    { val: 'Solo porque sí', sub: 'Recordarle cuánto importa' },
  ];

  function getStageConfig() {
    if (isFamilyRecipient()) {
      return {
        title: '¿Qué etapa de su vida quieres destacar?',
        sub: 'Así le damos el tono exacto de emoción y orgullo al guion.',
        options: [
          { val: 'Su juventud y raíces', sub: 'Cómo empezó todo y lo que construyó' },
          { val: 'Cómo nos sacó adelante', sub: 'Esfuerzo, cariño y sacrificio' },
          { val: 'Toda una vida en familia', sub: 'Anécdotas, risas y mesa llena' },
          { val: 'Lo que vivimos este 2026', sub: 'Gratitud por este año juntos' },
        ],
      };
    }
    if (isKidsRecipient()) {
      return {
        title: '¿Qué momento mágico quieres recordar?',
        sub: 'Los niños se emocionan al verse como los héroes del cuento.',
        options: [
          { val: 'Sus travesuras y risas de este año', sub: 'Lo rápido que están creciendo' },
          { val: 'Un viaje o aventura en familia', sub: 'Recuerdo que nunca van a olvidar' },
          { val: 'La magia de la Navidad en casa', sub: 'Luces, familia y deseos' },
          { val: 'Cuánto los amamos y creemos en ellos', sub: 'Un mensaje para guardar siempre' },
        ],
      };
    }
    return {
      title: '¿Cuánto tiempo llevan de historia?',
      sub: 'Nos ayuda a definir el ritmo narrativo del cuento.',
      options: [
        { val: 'Menos de 1 año', sub: 'Primeros recuerdos y chispa' },
        { val: '1 a 5 años', sub: 'Viajes, risas y aprendizaje' },
        { val: '5 a 15 años', sub: 'Hogar, retos y metas cumplidas' },
        { val: 'Más de 15 años / Toda la vida', sub: 'Un legado inolvidable' },
      ],
    };
  }

  function getSparkConfig() {
    if (isFamilyRecipient()) {
      return {
        title: '¿Qué es lo que más admiran de ella/ellos?',
        sub: 'Una frase sincera suya se convierte en una escena inolvidable.',
        qLabel: 'Un gesto, frase típica o momento que siempre recuerden',
        placeholder: 'Ej: Siempre nos espera con comida caliente, nos enseñó a nunca rendirnos...',
      };
    }
    if (isKidsRecipient()) {
      return {
        title: 'Cuéntanos qué hace único a tu pequeño/a',
        sub: 'Metemos sus gustos reales dentro de la historia.',
        qLabel: 'Sus cosas favoritas, juguete o mascota',
        placeholder: 'Ej: Ama el fútbol, no suelta a su perro Bruno y siempre se ríe antes de dormir...',
      };
    }
    return {
      title: 'Cuéntanos la chispa de su historia',
      sub: 'No hace falta redactar bonito: una frase tuya se convierte en una escena mágica.',
      qLabel: '¿Cómo empezó todo o qué los hace únicos?',
      placeholder: 'Ej: Nos conocimos en una fila de café, él derramó el tinto y no paramos de reír...',
    };
  }

  function getTitleSuggestions() {
    const names = state.protagonists || (isFamilyRecipient() ? 'Nuestra Familia' : 'Nosotros');
    if (isFamilyRecipient()) return [`Gracias, ${names}`, 'El Corazón de Nuestra Casa', 'Nuestra Historia en Navidad'];
    if (isKidsRecipient()) return [`El Cuento Mágico de ${names}`, 'Aventura de Nochebuena', `Héroes de la Navidad`];
    return [`${names}: Nuestra Navidad`, 'Como Empezó Todo', 'Nuestro Mejor Regalo'];
  }

  function choosePreviewImage() {
    if (localPhotoDataUrl) return localPhotoDataUrl;
    if (state.recipient.includes('mamá')) return 'assets/scene-family.jpg';
    if (state.recipient.includes('papá') || state.recipient.includes('abuelo')) return 'assets/older-couple-lights.jpg';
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

  function getOrderCode() {
    if (!state.orderCode) {
      const rand = Math.floor(1000 + Math.random() * 9000);
      state.orderCode = `NP-${rand}`;
      saveState();
    }
    return state.orderCode;
  }

  function buildOrderPayload() {
    const curr = getCurrency();
    const p = CONFIG.prices[curr];
    const extrasList = Object.keys(state.upsells)
      .filter((k) => state.upsells[k])
      .map((k) => `${CONFIG.upsellLabels[k]} (+${formatMoney(p.upsells[k], curr)})`);
    const total = calcTotal(curr);
    return {
      orderCode: getOrderCode(),
      buyerName: state.buyerName || '',
      recipient: state.recipient || 'No especificado',
      occasion: state.occasion || 'Navidad',
      durationLabel: state.durationLabel || 'No especificado',
      protagonists: state.protagonists || '2 personas',
      whereMet: state.whereMet || '',
      memory: state.memory || '',
      posterTitle: state.posterTitle || 'Nuestra Historia',
      dedication: state.dedication || '',
      planLabel: CONFIG.tierLabels[state.tier],
      extraPeople: state.extraPeople || 0,
      extrasText: extrasList.length ? extrasList.join('; ') : 'Ninguno',
      currency: curr,
      totalFormatted: formatMoney(total, curr),
      halfFormatted: formatMoney(total / 2, curr),
    };
  }

  async function sendOrderToSheet() {
    const url = String(CONFIG.sheetWebhookUrl || '').trim();
    if (!url) return false;
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(buildOrderPayload()),
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  function buildShortWhatsAppText() {
    const code = getOrderCode();
    const curr = getCurrency();
    const greeting = state.buyerName ? `¡Hola! Soy ${state.buyerName}.` : '¡Hola!';
    return `${greeting} Acabo de enviar mi pedido *#${code}* (${CONFIG.tierLabels[state.tier]} · ${formatMoney(calcTotal(curr), curr)}) en ${CONFIG.brandName}.\n\nAquí te mando 1 o 2 fotos para mi previa gratis de personajes antes de reservar con el 50%.`;
  }

  function buildOrderText() {
    const code = getOrderCode();
    const curr = getCurrency();
    const selectedUpsells = Object.keys(state.upsells)
      .filter((k) => state.upsells[k])
      .map((k) => `• ${CONFIG.upsellLabels[k]} (+${formatMoney(CONFIG.prices[curr].upsells[k], curr)})`)
      .join('\n');

    const lines = [
      `¡Hola! Quiero mi película personalizada en ${CONFIG.brandName} (*#${code}*):`,
      ``,
      `*Para:* ${state.recipient || 'No especificado'}`,
      `*Ocasión:* ${state.occasion || 'Navidad'}`,
      `*Etapa / tiempo:* ${state.durationLabel || 'No especificado'}`,
      `*Protagonistas:* ${state.protagonists || '2 personas'} (+${state.extraPeople} persona extra)`,
      `*Título de portada:* ${state.posterTitle || 'Nuestra Historia'}`,
      `*Cómo empezó / detalle:* ${state.whereMet || 'Te lo mando por aquí'}`,
      `*Recuerdo clave:* ${state.memory || 'Te lo mando por aquí'}`,
      `*Dedicatoria final:* ${state.dedication || 'Por definir'}`,
      ``,
      `*Plan:* ${CONFIG.tierLabels[state.tier]} (${formatMoney(CONFIG.prices[curr].base[state.tier], curr)})`,
      selectedUpsells ? `*Extras:*\n${selectedUpsells}` : `*Extras:* Ninguno`,
      `*Total estimado:* ${formatMoney(calcTotal(curr), curr)}`,
      ``,
      state.buyerName
        ? `Mi nombre es ${state.buyerName}. Quiero recibir primero la previa gratis de nuestros personajes por aquí antes de reservar con el 50%.`
        : `Quiero recibir primero la previa gratis de nuestros personajes por aquí antes de reservar con el 50%.`,
    ];
    return lines.join('\n');
  }

  function buildWhatsAppUrl(useShort = false) {
    const text = useShort ? buildShortWhatsAppText() : buildOrderText();
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
  }

  /* Update currency values in-place on Steps 6–7 without destroying input focus */
  window.refreshQuizCurrency = () => {
    const curr = getCurrency();
    const p = CONFIG.prices[curr];
    root.querySelectorAll('[data-q-tier-price]').forEach((el) => {
      el.textContent = formatMoney(p.base[el.dataset.qTierPrice], curr);
    });
    root.querySelectorAll('[data-q-upsell-price]').forEach((el) => {
      el.textContent = `+${formatMoney(p.upsells[el.dataset.qUpsellPrice], curr)}`;
    });
    const extraLabel = document.getElementById('f-extra-label');
    if (extraLabel) extraLabel.textContent = `Personas adicionales (más de 2): +${formatMoney(p.extraPerson, curr)} c/u`;
    const totalEl = document.getElementById('q-total-val');
    if (totalEl) totalEl.textContent = formatMoney(calcTotal(curr), curr);
    const totalLbl = document.getElementById('q-total-lbl');
    if (totalLbl) totalLbl.textContent = `Total estimado (${curr})`;
    const halfEl = document.getElementById('q-half-val');
    if (halfEl) {
      const half = calcTotal(curr) / 2;
      halfEl.textContent = formatMoney(half, curr);
    }
    const waBtn = document.getElementById('wa-submit-btn');
    if (waBtn) waBtn.href = buildWhatsAppUrl();
  };

  function renderProgress() {
    const pct = Math.round(((state.step + 1) / totalSteps) * 100);
    return `
      <div class="quiz-top">
        ${state.step > 0 ? `<button type="button" class="quiz-back" id="quiz-back-btn">← Atrás</button>` : `<span>Maqueta sin tarjeta</span>`}
        <span aria-live="polite">Paso ${state.step + 1} de ${totalSteps} · ${pct}%</span>
      </div>
      <div class="quiz-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${totalSteps}" aria-valuenow="${state.step + 1}">
        <div class="quiz-progress-bar" style="width:${pct}%"></div>
      </div>
    `;
  }

  function render() {
    let html = renderProgress();

    if (state.step === 0) {
      html += `
        <h1 class="quiz-title">¿A quién le quieres regalar esta película?</h1>
        <p class="quiz-sub">Un toque y avanzamos. Tardas menos de 2 minutos y ves la maqueta de su portada antes de pagar.</p>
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
      const cfg = getStageConfig();
      html += `
        <h1 class="quiz-title">${cfg.title}</h1>
        <p class="quiz-sub">${cfg.sub}</p>
        <div class="option-grid is-single">
          ${cfg.options.map((o) => `
            <button type="button" class="option-card ${state.durationLabel === o.val ? 'is-selected' : ''}" data-pick-time="${o.val}">
              <div><strong>${o.val}</strong><span>${o.sub}</span></div>
              <span class="option-arrow">›</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (state.step === 3) {
      const cfg = getSparkConfig();
      html += `
        <h1 class="quiz-title">${cfg.title}</h1>
        <p class="quiz-sub">${cfg.sub}</p>
        <div class="field-group">
          <label for="f-protagonists">Nombres de los protagonistas (y mascotas gratis)</label>
          <input id="f-protagonists" class="field-input" type="text" placeholder="Ej: Laura, Mateo y nuestro perro Milo" value="${escapeHtml(state.protagonists)}" />
        </div>
        <div class="field-group">
          <label for="f-where">${cfg.qLabel}</label>
          <textarea id="f-where" class="field-textarea" placeholder="${cfg.placeholder}">${escapeHtml(state.whereMet)}</textarea>
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Siguiente →</button>
        </div>
      `;
    } else if (state.step === 4) {
      const suggestions = getTitleSuggestions();
      html += `
        <h1 class="quiz-title">Un recuerdo inolvidable y el título de la portada</h1>
        <p class="quiz-sub">Ese detalle real es lo que hace que toda la sala se emocione al verlo en el TV.</p>
        <div class="field-group">
          <label for="f-memory">Anécdota o recuerdo favorito (opcional si prefieres enviarlo por audio)</label>
          <textarea id="f-memory" class="field-textarea" placeholder="Ej: Los domingos bailando en la cocina, el viaje a la costa, o lo mucho que lucha mamá por todos...">${escapeHtml(state.memory)}</textarea>
        </div>
        <div class="field-group">
          <label for="f-title">Título para la portada (toca una idea o escribe el tuyo)</label>
          <input id="f-title" class="field-input" type="text" placeholder="Ej: Laura & Mateo: Nuestra Navidad" value="${escapeHtml(state.posterTitle)}" />
          <div class="chip-row">
            ${suggestions.map((s) => `<button type="button" class="title-chip" data-title-chip="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
          </div>
        </div>
        <div class="field-group">
          <label for="f-dedication">Dedicatoria final (sale en los créditos al terminar)</label>
          <input id="f-dedication" class="field-input" type="text" placeholder="Ej: Para ti, con todo mi amor — Tu esposo" value="${escapeHtml(state.dedication)}" />
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Ver maqueta de portada →</button>
        </div>
      `;
    } else if (state.step === 5) {
      const displayTitle = state.posterTitle || (state.protagonists ? `La Historia de ${state.protagonists}` : 'Nuestra Historia de Navidad');
      html += `
        <h1 class="quiz-title">Maqueta de portada personalizada sin costo</h1>
        <p class="quiz-sub">Esta es una vista previa del diseño de portada con tus datos. Si quieres, prueba una foto tuya aquí abajo (<strong>no se sube a ningún servidor</strong>, solo la ves tú).</p>
        <div class="poster-preview">
          <img id="poster-preview-img" src="${choosePreviewImage()}" alt="Maqueta de portada de película personalizada" loading="eager" />
          <div class="poster-overlay">
            <div class="poster-top">Una película original · ${escapeHtml(state.occasion || 'Navidad')}</div>
            <div>
              <p class="poster-title">${escapeHtml(displayTitle)}</p>
              <p class="poster-sub">Incluye tu dedicatoria personalizada al final de la película</p>
            </div>
          </div>
          <div class="poster-watermark"><span>MAQUETA DE PORTADA</span></div>
        </div>
        <div class="photo-picker-box">
          <span><strong>Opcional:</strong> Previsualiza con tu foto (100% privado en tu celular)</span>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            Probar con mi foto
            <input type="file" id="local-photo-input" accept="image/*" style="display:none;" />
          </label>
        </div>
        <div class="privacy-note">
          Privacidad real: cuando nos envíes tus fotos por WhatsApp para producir la película, <strong>se eliminan 48 horas después de la entrega</strong>. Nunca publicamos nada sin tu permiso.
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
            <button type="button" class="option-card ${state.tier === k ? 'is-selected' : ''}" data-pick-tier="${k}" aria-pressed="${state.tier === k ? 'true' : 'false'}">
              <div>
                <strong>${CONFIG.tierLabels[k]}</strong>
                <span>${k === '300' ? 'El favorito: solo un poquito más por 1 minuto entero extra' : k === '200' ? 'Ideal para 8 a 10 recuerdos ilustrados' : 'Perfecto para un mensaje corto y directo'}</span>
              </div>
              <strong style="color:var(--crimson); white-space:nowrap;" data-q-tier-price="${k}">${formatMoney(p.base[k], curr)}</strong>
            </button>
          `).join('')}
        </div>

        <div class="field-group">
          <label id="f-extra-label" for="f-extra-people">Personas adicionales (más de 2): +${formatMoney(p.extraPerson, curr)} c/u</label>
          <select id="f-extra-people" class="field-input">
            ${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${state.extraPeople === n ? 'selected' : ''}>${n} persona(s) extra</option>`).join('')}
          </select>
        </div>

        <p style="font-weight:700; font-size:14px; margin:16px 0 8px;">Extras opcionales (muy recomendados):</p>
        <div class="option-grid is-single">
          ${Object.keys(CONFIG.upsellLabels).map((k) => `
            <button type="button" class="option-card ${state.upsells[k] ? 'is-selected' : ''}" data-toggle-upsell="${k}" aria-pressed="${state.upsells[k] ? 'true' : 'false'}">
              <div><strong>${CONFIG.upsellLabels[k]}</strong><span data-q-upsell-status="${k}">${state.upsells[k] ? 'Agregado ✓' : 'Toca para agregar'}</span></div>
              <strong style="color:var(--crimson); white-space:nowrap;" data-q-upsell-price="${k}">+${formatMoney(p.upsells[k], curr)}</strong>
            </button>
          `).join('')}
        </div>

        <div class="summary-box">
          <div class="summary-line"><span id="q-total-lbl">Total estimado (${curr})</span><span id="q-total-val">${formatMoney(calcTotal(curr), curr)}</span></div>
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Confirmar resumen →</button>
        </div>
      `;
    } else {
      const curr = getCurrency();
      const p = CONFIG.prices[curr];
      const waOk = isRealWhatsAppConfigured();
      if (!waOk) console.error('[Nuestra Película] CONFIG.whatsappNumber sigue siendo placeholder (573000000000). Reemplázalo en app.js antes de publicar pauta.');
      const waUrl = buildWhatsAppUrl();
      const half = calcTotal(curr) / 2;
      html += `
        <h1 class="quiz-title">¡Todo listo para crear tu película!</h1>
        <p class="quiz-sub">Reserva tu cupo enviando este resumen por WhatsApp. Solo pagas el <strong>50% para reservar</strong> (<span id="q-half-val">${formatMoney(half, curr)}</span>) y el 50% restante <strong>solo cuando apruebes el guion y la muestra con marca de agua</strong>. Si no alcanzamos a entregar antes del 24 a las 4:00 p. m., te devolvemos el 100%.</p>
        ${!waOk ? `<div class="warn-banner"><strong>Modo vista previa:</strong> aún falta configurar el número real de WhatsApp en <code>app.js</code>. Puedes probar <strong>Copiar resumen</strong> aquí abajo.</div>` : ''}
        <div class="field-group">
          <label for="f-buyer">Tu nombre (para saludarte en WhatsApp)</label>
          <input id="f-buyer" class="field-input" type="text" placeholder="Ej: Carlos Gómez" value="${escapeHtml(state.buyerName)}" />
        </div>
        <div class="summary-box" id="quiz-summary-copy">
          <div class="summary-line"><span>Para</span><strong>${escapeHtml(state.recipient || 'No especificado')}</strong></div>
          <div class="summary-line"><span>Ocasión</span><strong>${escapeHtml(state.occasion || 'Navidad')}</strong></div>
          <div class="summary-line"><span>Plan</span><strong>${CONFIG.tierLabels[state.tier]}</strong></div>
          <div class="summary-line"><span>Personas extra</span><strong>${state.extraPeople}</strong></div>
          ${Object.keys(state.upsells).filter((k) => state.upsells[k]).map((k) => `
            <div class="summary-line"><span>${CONFIG.upsellLabels[k]}</span><strong data-q-upsell-price="${k}">+${formatMoney(p.upsells[k], curr)}</strong></div>
          `).join('')}
          <div class="summary-line"><span id="q-total-lbl">Total (${curr})</span><span id="q-total-val">${formatMoney(calcTotal(curr), curr)}</span></div>
        </div>
        <div class="quiz-footer-actions">
          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-lg" id="wa-submit-btn">Enviar pedido por WhatsApp →</a>
          <button type="button" class="btn btn-secondary btn-lg" id="copy-order-btn">Copiar resumen</button>
          ${CONFIG.paymentLink ? `<a href="${CONFIG.paymentLink}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-lg">Pagar con tarjeta / PSE</a>` : ''}
        </div>
        <div class="privacy-note">
          <strong>Pagos en Colombia y desde el exterior:</strong> Nequi, Daviplata, Bancolombia, QR Bre-B, PSE y <strong>Link de pago Bold en COP o USD</strong> (tarjetas internacionales desde EE. UU., España y Canadá). También PayPal como respaldo.
        </div>
      `;
    }

    root.innerHTML = html;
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
    saveState();
  }

  function bindEvents() {
    const back = document.getElementById('quiz-back-btn');
    if (back) back.addEventListener('click', () => { saveTextFields(); goToStep(state.step - 1); });

    const next = document.getElementById('quiz-next-btn');
    if (next) next.addEventListener('click', () => { saveTextFields(); goToStep(state.step + 1); });

    root.querySelectorAll('[data-pick-recipient]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.recipient = btn.dataset.pickRecipient;
        goToStep(1);
      });
    });

    root.querySelectorAll('[data-pick-occasion]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.occasion = btn.dataset.pickOccasion;
        goToStep(2);
      });
    });

    root.querySelectorAll('[data-pick-time]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.durationLabel = btn.dataset.pickTime;
        goToStep(3);
      });
    });

    root.querySelectorAll('[data-title-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const input = document.getElementById('f-title');
        if (input) input.value = chip.dataset.titleChip;
        state.posterTitle = chip.dataset.titleChip;
        saveState();
      });
    });

    const localPhotoInput = document.getElementById('local-photo-input');
    if (localPhotoInput) {
      localPhotoInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          localPhotoDataUrl = String(reader.result || '');
          const img = document.getElementById('poster-preview-img');
          if (img && localPhotoDataUrl) img.src = localPhotoDataUrl;
        };
        reader.readAsDataURL(file);
      });
    }

    /* Toggle tier IN PLACE (no innerHTML wipe -> zero phantom hover border!) */
    root.querySelectorAll('[data-pick-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tier = btn.dataset.pickTier;
        saveState();
        root.querySelectorAll('[data-pick-tier]').forEach((b) => {
          const active = b.dataset.pickTier === state.tier;
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        window.refreshQuizCurrency();
      });
    });

    /* Toggle upsells IN PLACE (no innerHTML wipe -> zero phantom hover border!) */
    root.querySelectorAll('[data-toggle-upsell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.toggleUpsell;
        state.upsells[k] = !state.upsells[k];
        saveState();
        btn.classList.toggle('is-selected', state.upsells[k]);
        btn.setAttribute('aria-pressed', state.upsells[k] ? 'true' : 'false');
        const st = btn.querySelector(`[data-q-upsell-status="${k}"]`);
        if (st) st.textContent = state.upsells[k] ? 'Agregado ✓' : 'Toca para agregar';
        window.refreshQuizCurrency();
      });
    });

    const extraEl = document.getElementById('f-extra-people');
    if (extraEl) {
      extraEl.addEventListener('change', () => {
        state.extraPeople = parseInt(extraEl.value, 10) || 0;
        saveState();
        window.refreshQuizCurrency();
      });
    }

    const buyerEl = document.getElementById('f-buyer');
    const waBtn = document.getElementById('wa-submit-btn');
    if (buyerEl && waBtn) {
      buyerEl.addEventListener('input', () => {
        state.buyerName = buyerEl.value.trim();
        saveState();
        waBtn.href = buildWhatsAppUrl();
      });
    }

    if (waBtn && isRealWhatsAppConfigured() && String(CONFIG.sheetWebhookUrl || '').trim()) {
      waBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        const prev = waBtn.textContent;
        waBtn.textContent = 'Guardando pedido...';
        const saved = await sendOrderToSheet();
        waBtn.textContent = prev;
        const targetUrl = buildWhatsAppUrl(saved);
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      });
    } else if (waBtn && !isRealWhatsAppConfigured()) {
      waBtn.addEventListener('click', (e) => {
        e.preventDefault();
        copyText(buildOrderText()).then(() => {
          waBtn.textContent = 'Resumen copiado (falta WhatsApp real)';
        });
      });
    }

    const copyOrderBtn = document.getElementById('copy-order-btn');
    if (copyOrderBtn) {
      copyOrderBtn.addEventListener('click', async () => {
        const ok = await copyText(buildOrderText());
        copyOrderBtn.textContent = ok ? '¡Resumen copiado!' : 'Copia manual requerida';
        setTimeout(() => { copyOrderBtn.textContent = 'Copiar resumen'; }, 2000);
      });
    }
  }

  render();
}

/* ---------- Copy-to-Clipboard for Ad Studio (anuncios.html) ---------- */
function initCopyButtons() {
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      const ok = await copyText(target.textContent.trim());
      const prev = btn.textContent;
      btn.textContent = ok ? '¡Copiado!' : 'Error al copiar';
      setTimeout(() => { btn.textContent = prev; }, 1600);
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
