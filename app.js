/* ==========================================================================
   Nuestra Película — 18-Step Branched Tap-to-Advance Quiz + Sheets/Drive Sync
   CONFIG: ya tiene tu WhatsApp real (+57 314 864 1874).
   Cuando implementes produccion/apps-script-pedidos.gs, pega la URL /exec abajo.
   ========================================================================== */

const CONFIG = {
  brandName: 'Nuestra Película',
  whatsappNumber: '573148641874', // +57 314 864 1874
  sheetWebhookUrl: 'https://script.google.com/macros/s/AKfycbxDCmz_0vWrfeD7-9ujkmcw2_rT_J9F86Mu-hQtI3qXygrCuJi9JBE9rPbi5ZKkqYxspQ/exec',
  paymentLink: '', // <-- OPCIONAL: tu link de pago Bold / Wompi
  standardCutoffIso: '2026-12-22T23:59:59-05:00',
  christmasEveIso: '2026-12-24T16:00:00-05:00',
  prices: {
    COP: {
      code: 'COP',
      base: { '130': 89000, '200': 119000, '300': 139000 },
      extraPerson: 15000,
      upsells: { carta: 29000, cancion: 49000, pdf: 39000, express: 45000 },
      format: (n) => `$${Math.round(n).toLocaleString('es-CO')} COP`,
    },
    USD: {
      code: 'USD',
      base: { '130': 39, '200': 54, '300': 59 },
      extraPerson: 6,
      upsells: { carta: 12, cancion: 22, pdf: 16, express: 18 },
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

/* ---------- Safe Storage, Clipboard & Image Compression ---------- */
let memoryCurrency = 'COP';

function safeStorageGet(store, key) {
  try { return store.getItem(key); } catch (_) { return null; }
}
function safeStorageSet(store, key, val) {
  try { store.setItem(key, val); } catch (_) {}
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {}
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

function compressImageFile(file, maxSide = 1200, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_error'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('img_error'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (Math.max(w, h) > maxSide) {
          const ratio = maxSide / Math.max(w, h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          name: file.name || 'foto.jpg',
          dataUrl: canvas.toDataURL('image/jpeg', quality),
        });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function isRealWhatsAppConfigured() {
  const digits = String(CONFIG.whatsappNumber || '').replace(/\D/g, '');
  return digits.length >= 10 && digits !== '573000000000';
}

/* ---------- Currency State ---------- */
function getCurrency() {
  const saved = safeStorageGet(window.localStorage, 'np_currency');
  return saved === 'USD' || saved === 'COP' ? saved : memoryCurrency;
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
    el.textContent = p.format(p.base[el.dataset.priceTier]);
  });
  document.querySelectorAll('[data-price-upsell]').forEach((el) => {
    el.textContent = `+${p.format(p.upsells[el.dataset.priceUpsell])}`;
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

/* ---------- 3-Phase Dynamic Urgency Bar ---------- */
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

  dots.forEach((dot, i) => dot.addEventListener('click', () => renderSlide(i)));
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

/* ==========================================================================
   18-STEP BRANCHED TAP-TO-ADVANCE QUIZ ENGINE (crear.html)
   Branches: 'couple' | 'kids' | 'parents' | 'friend'
   ========================================================================== */
function getBranchForRecipient(recipient) {
  const r = String(recipient || '').toLowerCase();
  if (/hijo|hija|niñ|bebe|bebé|sobrin/.test(r)) return 'kids';
  if (/mamá|mama|papá|papa|abuel|familia/.test(r)) return 'parents';
  if (/pareja/.test(r)) return 'couple';
  if (/amig|otra persona/.test(r)) return 'friend';
  return 'couple';
}

const BRANCH_COPY = {
  couple: {
    stage: {
      title: '¿Cuánto tiempo llevan juntos?',
      sub: 'Nos ayuda a darle el ritmo perfecto a su historia.',
      options: [
        ['Menos de 1 año', 'Primeros recuerdos y chispa'],
        ['1 a 5 años', 'Viajes, risas y aprendizaje'],
        ['5 a 15 años', 'Hogar, retos y metas cumplidas'],
        ['15 a 30 años', 'Una vida compartida'],
        ['Más de 30 años', 'Un amor de película'],
      ],
    },
    s1: {
      title: '¿Dónde se conocieron?',
      sub: 'El punto de partida de la primera escena.',
      options: [
        ['En línea o por una app', 'Un mensaje que lo cambió todo'],
        ['Por amigos en común', 'Casualidad con cómplices'],
        ['En el trabajo o la U', 'Miradas entre tareas y café'],
        ['En una fiesta o salida', 'Una noche que se alargó'],
        ['De toda la vida / destino', 'Caminos que se cruzaron solos'],
      ],
    },
    s2: {
      title: '¿Cómo empezó su historia?',
      sub: 'Elegimos el tono exacto del inicio.',
      options: [
        ['Amor a primera vista', 'Supimos desde el primer día'],
        ['Primero fuimos amigos', 'Y poco a poco nació todo'],
        ['Nos costó al principio', 'Pero valió cada intento'],
        ['Relación a distancia', 'Mensajes, llamadas o vuelos'],
        ['Se volvió serio sin pensarlo', 'El corazón decidió rápido'],
      ],
    },
    s3: {
      title: '¿De qué todavía se ríen hoy?',
      sub: 'Ese momento chistoso que solo ustedes entienden.',
      options: [
        ['Alguien estaba muy nervioso en la 1ra cita', 'Timidez que hoy da risa'],
        ['Algo se regó o salió mal', 'Un pequeño desastre adorable'],
        ['Nos perdimos o nos cogió la tarde', 'Aventura improvisada'],
        ['Un chiste interno que nadie más entiende', 'Nuestro idioma secreto'],
        ['Nuestras caras de sueño o baile en casa', 'La vida real sin filtros'],
      ],
    },
    s4: {
      title: '¿Qué es lo que más los identifica hoy?',
      sub: 'Esta será la escena más cálida de su película.',
      options: [
        ['Cocinar juntos o tomar tinto', 'Rituales simples en casa'],
        ['Ver pelis y series abrazados', 'El mejor plan de viernes'],
        ['Viajar y descubrir lugares', 'Maletas llenas de recuerdos'],
        ['Reírnos de cualquier bobada', 'Complicidad total'],
        ['Apoyarnos en las difíciles', 'Equipo pase lo que pase'],
      ],
    },
    titles: (names) => [`${names}: Nuestra Navidad`, 'Cómo Empezó Todo', 'Nuestro Mejor Regalo'],
    dedications: ['Te elijo hoy y siempre.', 'Gracias por ser mi hogar esta Navidad.', 'Por muchos diciembres más juntos.'],
  },
  kids: {
    stage: {
      title: '¿Qué edad tiene tu pequeño/a?',
      sub: 'Adaptamos el estilo de cuento y el tono de la narración.',
      options: [
        ['0 a 2 años', 'Ternura y primeros pasos'],
        ['3 a 5 años', 'Pura fantasía y asombro'],
        ['6 a 9 años', 'Aventura de héroes'],
        ['10 a 13 años', 'Sueños grandes y valentía'],
      ],
    },
    s1: {
      title: '¿Cómo es su personalidad?',
      sub: 'Así retratamos su esencia en cada escena.',
      options: [
        ['Alegre y travieso/a', 'Nunca para de reír ni correr'],
        ['Curioso/a e imaginativo/a', 'Inventa mundos en casa'],
        ['Cariñoso/a y dulce', 'Abrazos que lo curan todo'],
        ['Valiente y decidido/a', 'No le tiene miedo a nada'],
        ['Súper creativo/a', 'Dibuja, baila o canta siempre'],
      ],
    },
    s2: {
      title: '¿Qué no puede faltar en su día a día?',
      sub: 'Lo convertimos en un detalle mágico dentro del cuento.',
      options: [
        ['Su juguete o peluche favorito', 'Su compañero fiel'],
        ['Jugar fútbol, correr o bici', 'Energía sin fin'],
        ['Pintar, cantar o escuchar cuentos', 'Corazón de artista'],
        ['Jugar con su mascota', 'Aventuras de dos'],
        ['Cuentos antes de dormir', 'El momento más especial'],
      ],
    },
    s3: {
      title: '¿Cuál es su travesura o momento más gracioso?',
      sub: 'Esa escena que los hará reír toda la noche.',
      options: [
        ['Ponerse los zapatos grandes de papá/mamá', 'Ya se siente gigante'],
        ['Esconder dulces o comida', 'Mini detective experto'],
        ['Quedarse dormido en cualquier lado', 'Cansado de tanto jugar'],
        ['Hacer caras chistosas y bailecitos', 'El alma de la casa'],
        ['Hacer preguntas imposibles', 'Pequeño sabio curioso'],
      ],
    },
    s4: {
      title: '¿Qué deseo quieres dejarle en su película?',
      sub: 'El cierre emocional que guardará por años.',
      options: [
        ['Que nunca deje de soñar', 'Puede lograrlo todo'],
        ['Que sepa lo mucho que lo amamos', 'Siempre tendrá su hogar'],
        ['Que conserve su alegría única', 'Ilumina nuestra familia'],
        ['Que sea valiente y bondadoso/a', 'Un corazón gigante'],
      ],
    },
    titles: (names) => [`El Cuento Mágico de ${names}`, 'Héroes de la Navidad', `La Gran Aventura de ${names}`],
    dedications: ['Nunca dejes de creer en la magia.', 'Eres el regalo más grande de nuestras vidas.', 'Te amamos hasta el cielo y de regreso.'],
  },
  parents: {
    stage: {
      title: '¿Qué etapa de su vida quieres destacar?',
      sub: 'Así le damos el tono exacto de emoción y gratitud.',
      options: [
        ['Su juventud y raíces', 'Cómo empezó todo'],
        ['Cómo nos sacó adelante', 'Esfuerzo, entrega y cariño'],
        ['Toda una vida en familia', 'Mesa llena y anécdotas'],
        ['Lo que vivimos este 2026', 'Gratitud por este año juntos'],
      ],
    },
    s1: {
      title: '¿Qué es lo que más admiras de ella o ellos?',
      sub: 'Esta será la esencia de la primera parte.',
      options: [
        ['Su fuerza para no rendirse jamás', 'Ejemplo de vida'],
        ['Su forma de cuidar a todos', 'El corazón de la casa'],
        ['Su alegría y sentido del humor', 'Risa que llena la sala'],
        ['Su sabiduría y consejos', 'Guía en cada paso'],
        ['Su amor incondicional', 'Siempre está ahí'],
      ],
    },
    s2: {
      title: '¿A qué huele o sabe su casa?',
      sub: 'Un detalle de casa que hace sentir la película súper real.',
      options: [
        ['Café recién hecho y charla larga', 'Mañanas inolvidables'],
        ['Comida casera hecha con amor', 'La receta que nadie iguala'],
        ['Buñuelos, natilla y villancicos', 'Diciembre en familia'],
        ['Abrazos largos en la entrada', 'Sentirse en casa al instante'],
      ],
    },
    s3: {
      title: '¿Qué frase o costumbre los describe 100%?',
      sub: 'La pondremos viva en la narración.',
      options: [
        ['“¿Ya comiste?” / cuidar que nada falte', 'Amor en cada detalle'],
        ['Llamar solo para saber cómo estamos', 'Siempre pendientes'],
        ['Contar historias de antes en la mesa', 'Memoria viva de la familia'],
        ['Reírse fuerte en cada reunión', 'Alegría contagiosa'],
        ['Estar firmes incluso a la distancia', 'Amor sin fronteras'],
      ],
    },
    s4: {
      title: '¿Cómo verán la película este 24?',
      sub: 'Para ajustar el final del cuento.',
      options: [
        ['Todos juntos en la sala', 'El TV encendido en familia'],
        ['En videollamada porque estoy lejos', 'Abrazos desde otra ciudad o país'],
        ['En familia íntima o mano a mano', 'Un momento tranquilo y emotivo'],
      ],
    },
    titles: (names) => [`Gracias, ${names}`, 'El Corazón de Nuestra Casa', 'Nuestra Historia en Navidad'],
    dedications: ['Gracias por darnos tanto amor cada día.', 'Todo lo bueno que somos viene de ti.', 'Aunque estemos lejos, siempre somos casa.'],
  },
  friend: {
    stage: {
      title: '¿Hace cuánto se conocen?',
      sub: 'Para medir el nivel de nostalgia y risas.',
      options: [
        ['1 a 3 años', 'Química inmediata'],
        ['4 a 10 años', 'Múltiples etapas juntos'],
        ['Más de 10 años', 'Familia que uno escoge'],
        ['Desde el colegio / infancia', 'Historia eterna'],
      ],
    },
    s1: {
      title: '¿Dónde nació esa amistad?',
      sub: 'La escena de apertura del cuento.',
      options: [
        ['Colegio o universidad', 'Aulas, tareas y risas'],
        ['El trabajo', 'Supervivientes de la oficina'],
        ['Por amigos o una fiesta', 'Conexión al instante'],
        ['Vecinos o familia', 'Toda una vida cerca'],
      ],
    },
    s2: {
      title: '¿Cuál es su plan clásico?',
      sub: 'Lo que siempre hacen cuando se ven.',
      options: [
        ['Ponerse al día con café o polas', 'Terapia gratis de horas'],
        ['Viajes o paseos improvisados', 'Aventuras sin mapa'],
        ['Reírnos a carcajadas', 'Cero filtros'],
        ['Aconsejarnos en los momentos duros', 'Lealtad real'],
      ],
    },
    s3: {
      title: '¿Qué los hace una dupla imparable?',
      sub: 'El alma de la película.',
      options: [
        ['Nos leemos la mente con una mirada', 'Complicidad máxima'],
        ['Sobrevivimos mil locuras juntos', 'Anécdotas infinitas'],
        ['Celebramos los logros del otro como propios', 'Cero envidia'],
        ['Nunca fallamos cuando hay un problema', 'Incondicionales'],
      ],
    },
    s4: {
      title: '¿Qué quieres que recuerde este 24?',
      sub: 'Para cerrar con fuerza.',
      options: [
        ['Que es la familia que yo escogí', 'Emoción pura'],
        ['Que vienen mil aventuras más', 'Brindis por el 2027'],
        ['Gracias por estar siempre', 'Gratitud sincera'],
      ],
    },
    titles: (names) => [`${names}: Amigos de Película`, 'Complicidad Total', 'Gracias por Estar Siempre'],
    dedications: ['Gracias por ser la familia que escogí.', '¡Por mil aventuras más en 2027!', 'Siempre contigo, pase lo que pase.'],
  },
};

function initQuiz() {
  const root = document.getElementById('quiz-root');
  if (!root) return;

  const STORAGE_KEY = 'np_quiz_state_v2';
  const params = new URLSearchParams(window.location.search);
  const urlTier = ['130', '200', '300'].includes(params.get('plan')) ? params.get('plan') : null;
  const urlFor = params.get('para') || null;

  // Keep photos in memory (avoid overflowing sessionStorage 5MB limit)
  let uploadedPhotos = [];

  const defaultState = {
    step: 0,
    orderCode: '',
    recipient: '',
    branch: 'couple',
    occasion: '',
    stage: '',
    scene1: '',
    scene2: '',
    scene3: '',
    scene4: '',
    mood: '',
    setting: '',
    protagonistCount: '',
    extraPeople: 0,
    pet: 'No por ahora',
    protagonists: '',
    extraNote: '',
    posterTitle: '',
    dedication: '',
    tier: '300',
    upsells: { carta: false, cancion: false, pdf: false, express: false },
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
    state.branch = getBranchForRecipient(urlFor);
    if (state.step === 0) state.step = 1;
  }

  const TOTAL_STEPS = 18;

  function saveState() {
    safeStorageSet(window.sessionStorage, STORAGE_KEY, JSON.stringify(state));
  }

  let isSubmitting = false;

  function getOrderCode() {
    if (!state.orderCode) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let suffix = '';
      for (let i = 0; i < 6; i += 1) suffix += chars[Math.floor(Math.random() * chars.length)];
      state.orderCode = `NP-${suffix}`;
      saveState();
    }
    return state.orderCode;
  }

  function resetBranchFieldsIfChanged(nextBranch) {
    if (nextBranch !== state.branch) {
      state.branch = nextBranch;
      state.stage = '';
      state.scene1 = '';
      state.scene2 = '';
      state.scene3 = '';
      state.scene4 = '';
      state.posterTitle = '';
      state.dedication = '';
    }
  }

  function syncCountLabelFromExtra(extra) {
    if (extra <= 0) state.protagonistCount = state.branch !== 'couple' ? '1 protagonista (solo él/ella)' : '2 personas (incluidas)';
    else if (extra === 1) state.protagonistCount = '3 personas (+1 extra)';
    else if (extra === 2) state.protagonistCount = '4 personas (+2 extra)';
    else state.protagonistCount = '5 o más personas (+3 extra)';
  }

  function goToStep(nextStep, pushHistory = true) {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, nextStep));
    state.step = clamped;
    saveState();
    if (pushHistory) {
      try { window.history.pushState({ step: clamped }, '', `#paso-${clamped + 1}`); } catch (_) {}
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  try { window.history.replaceState({ step: state.step }, '', `#paso-${state.step + 1}`); } catch (_) {}
  window.addEventListener('popstate', (e) => {
    if (e.state && typeof e.state.step === 'number') {
      state.step = Math.max(0, Math.min(TOTAL_STEPS - 1, e.state.step));
      saveState();
      render();
    }
  });

  window.addEventListener('pageshow', () => {
    isSubmitting = false;
    const btn = document.getElementById('wa-submit-btn');
    if (btn) {
      btn.removeAttribute('aria-disabled');
      btn.style.pointerEvents = '';
      btn.textContent = 'Enviar y pedir previa por WhatsApp →';
    }
  });

  function calcTotal(curr = getCurrency()) {
    const p = CONFIG.prices[curr];
    let total = p.base[state.tier] + (Number(state.extraPeople) || 0) * p.extraPerson;
    Object.keys(state.upsells).forEach((k) => { if (state.upsells[k]) total += p.upsells[k]; });
    return total;
  }

  function choosePreviewImage() {
    if (uploadedPhotos.length && uploadedPhotos[0].dataUrl) return uploadedPhotos[0].dataUrl;
    if (state.branch === 'kids') return 'assets/kids-magic.jpg';
    if (state.branch === 'parents') return state.recipient.includes('mamá') ? 'assets/scene-family.jpg' : 'assets/older-couple-lights.jpg';
    return 'assets/scene-couple.jpg';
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
      branch: state.branch,
      occasion: state.occasion || 'Navidad',
      stage: state.stage || '',
      scene1: state.scene1 || '',
      scene2: state.scene2 || '',
      scene3: state.scene3 || '',
      scene4: state.scene4 || '',
      mood: state.mood || '',
      setting: state.setting || '',
      protagonists: state.protagonists || 'Por confirmar',
      pet: state.pet || 'No por ahora',
      extraNote: state.extraNote || '',
      posterTitle: state.posterTitle || 'Nuestra Historia',
      dedication: state.dedication || 'Por definir',
      planLabel: CONFIG.tierLabels[state.tier],
      extraPeople: Number(state.extraPeople) || 0,
      extrasText: extrasList.length ? extrasList.join('; ') : 'Ninguno',
      currency: curr,
      totalFormatted: formatMoney(total, curr),
      halfFormatted: formatMoney(total / 2, curr),
      photos: uploadedPhotos.slice(0, 2).map((ph) => ({ name: ph.name, dataUrl: ph.dataUrl })),
    };
  }

  async function sendOrderToSheetAndDrive() {
    const url = String(CONFIG.sheetWebhookUrl || '').trim();
    if (!url) return false;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 9000) : null;
    try {
      // Apps Script Web Apps respond with opaque no-cors; timeout/network failures fall back to full WhatsApp summary.
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(buildOrderPayload()),
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      return true;
    } catch (_) {
      return false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function buildShortWhatsAppText() {
    const code = getOrderCode();
    const curr = getCurrency();
    const hello = state.buyerName ? `¡Hola! Soy ${state.buyerName}.` : '¡Hola!';
    const photoNote = uploadedPhotos.length
      ? `Adjunté ${uploadedPhotos.length} foto(s) en el formulario (si no te llegan, te las reenvío por aquí).`
      : `Aquí te mando 1 o 2 fotos para mi previa gratis.`;
    return `${hello} Acabo de enviar mi pedido *#${code}* (${CONFIG.tierLabels[state.tier]} · ${formatMoney(calcTotal(curr), curr)}) en ${CONFIG.brandName}. ${photoNote}`;
  }

  function buildFullOrderText() {
    const code = getOrderCode();
    const curr = getCurrency();
    const extraCount = Number(state.extraPeople) || 0;
    const extras = Object.keys(state.upsells)
      .filter((k) => state.upsells[k])
      .map((k) => `• ${CONFIG.upsellLabels[k]} (+${formatMoney(CONFIG.prices[curr].upsells[k], curr)})`)
      .join('\n');
    const cleanNote = String(state.extraNote || '').slice(0, 320);
    return [
      `¡Hola! Quiero mi película personalizada en ${CONFIG.brandName} (*#${code}*):`,
      ``,
      `*Para:* ${state.recipient || 'No especificado'} (${state.branch})`,
      `*Ocasión:* ${state.occasion || 'Navidad'}`,
      `*Etapa / tiempo:* ${state.stage || '-'}`,
      `*Escena 1:* ${state.scene1 || '-'}`,
      `*Escena 2:* ${state.scene2 || '-'}`,
      `*Escena 3:* ${state.scene3 || '-'}`,
      `*Escena 4:* ${state.scene4 || '-'}`,
      `*Emoción / Ambiente:* ${state.mood || '-'} · ${state.setting || '-'}`,
      `*Protagonistas:* ${state.protagonists || 'Por confirmar'} (+${extraCount} extra) · *Mascota:* ${state.pet || 'No por ahora'}`,
      `*Fotos:* ${uploadedPhotos.length ? `${uploadedPhotos.length} seleccionada(s) (las adjunto aquí)` : 'Las mando por aquí'}`,
      cleanNote ? `*Detalle extra:* ${cleanNote}` : '',
      `*Título portada:* ${state.posterTitle || 'Nuestra Historia'}`,
      `*Dedicatoria:* ${state.dedication || 'Por definir'}`,
      ``,
      `*Plan:* ${CONFIG.tierLabels[state.tier]} (${formatMoney(CONFIG.prices[curr].base[state.tier], curr)})`,
      extras ? `*Extras:*\n${extras}` : `*Extras:* Ninguno`,
      `*Total:* ${formatMoney(calcTotal(curr), curr)} (50%: ${formatMoney(calcTotal(curr) / 2, curr)})`,
      ``,
      state.buyerName
        ? `Mi nombre es ${state.buyerName}. Quiero recibir la previa gratis de nuestros personajes antes de reservar con el 50%.`
        : `Quiero recibir la previa gratis de nuestros personajes antes de reservar con el 50%.`,
    ].filter(Boolean).join('\n');
  }

  function buildWhatsAppUrl(useShort = false) {
    let text = useShort ? buildShortWhatsAppText() : buildFullOrderText();
    if (encodeURIComponent(text).length > 1800) {
      text = `${text.slice(0, 1100)}\n...(resumen acortado; usa Copiar resumen)`;
    }
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
  }

  window.refreshQuizCurrency = () => {
    const curr = getCurrency();
    const p = CONFIG.prices[curr];
    root.querySelectorAll('[data-q-tier-price]').forEach((el) => {
      el.textContent = formatMoney(p.base[el.dataset.qTierPrice], curr);
    });
    root.querySelectorAll('[data-q-upsell-price]').forEach((el) => {
      el.textContent = `+${formatMoney(p.upsells[el.dataset.qUpsellPrice], curr)}`;
    });
    const extraLbl = document.getElementById('f-extra-label');
    if (extraLbl) extraLbl.textContent = `Personas extra (+2): +${formatMoney(p.extraPerson, curr)} c/u`;
    const totalEl = document.getElementById('q-total-val');
    if (totalEl) totalEl.textContent = formatMoney(calcTotal(curr), curr);
    const totalLbl = document.getElementById('q-total-lbl');
    if (totalLbl) totalLbl.textContent = `Total estimado (${curr})`;
    const halfEl = document.getElementById('q-half-val');
    if (halfEl) halfEl.textContent = formatMoney(calcTotal(curr) / 2, curr);
    const waBtn = document.getElementById('wa-submit-btn');
    if (waBtn && !String(CONFIG.sheetWebhookUrl || '').trim()) {
      waBtn.href = buildWhatsAppUrl(false);
    }
  };

  function renderProgress() {
    const pct = Math.round(((state.step + 1) / TOTAL_STEPS) * 100);
    return `
      <div class="quiz-top">
        ${state.step > 0 ? `<button type="button" class="quiz-back" id="quiz-back-btn">← Atrás</button>` : `<span>Previa gratis · Sin tarjeta</span>`}
        <span aria-live="polite">Paso ${state.step + 1} de ${TOTAL_STEPS} · ${pct}%</span>
      </div>
      <div class="quiz-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${TOTAL_STEPS}" aria-valuenow="${state.step + 1}">
        <div class="quiz-progress-bar" style="width:${pct}%"></div>
      </div>
    `;
  }

  function renderTapStep(title, sub, options, currentVal, dataAttr) {
    return `
      <h1 class="quiz-title">${title}</h1>
      <p class="quiz-sub">${sub}</p>
      <div class="option-grid ${options.length <= 4 ? 'is-single' : ''}">
        ${options.map(([val, desc]) => `
          <button type="button" class="option-card ${currentVal === val ? 'is-selected' : ''}" ${dataAttr}="${escapeHtml(val)}">
            <div><strong>${val}</strong>${desc ? `<span>${desc}</span>` : ''}</div>
            <span class="option-arrow">›</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  function render() {
    const b = BRANCH_COPY[state.branch] || BRANCH_COPY.couple;
    let html = renderProgress();

    if (state.step === 0) {
      html += renderTapStep(
        '¿A quién le quieres regalar esta película?',
        'Casi todo es de un solo toque. Las preguntas se adaptan automáticamente a tu elección.',
        [
          ['Mi pareja (ella)', 'Novia, esposa o prometida'],
          ['Mi pareja (él)', 'Novio, esposo o prometido'],
          ['Mi hijo o hija', 'Cuento mágico donde es el héroe'],
          ['Mi mamá', 'La reina de la casa'],
          ['Mi papá', 'Ejemplo y corazón de la familia'],
          ['Mis papás', 'Su historia de vida juntos'],
          ['Mis abuelos', 'Para emocionar a toda la mesa'],
          ['Mi mejor amigo/a', 'Aventuras y complicidad real'],
          ['Una pareja amiga', 'Regalo único que nadie espera'],
          ['Otra persona especial', 'Adaptamos la historia'],
        ],
        state.recipient,
        'data-pick-recipient'
      );
    } else if (state.step === 1) {
      const occasionOpts = state.branch === 'kids'
        ? [
            ['Navidad (24 de dic)', 'Para ver en el TV en Nochebuena'],
            ['Cumpleaños', 'Un regalo inolvidable'],
            ['Fin de Año 2026 / Bienvenido 2027', 'Resumen mágico del año'],
            ['Porque sí', 'Recordarle cuánto lo amamos'],
          ]
        : [
            ['Navidad (24 de dic)', 'Para ver en el TV en Nochebuena'],
            ['Fin de Año 2026 / Bienvenido 2027', 'Resumen emotivo del año'],
            ['Aniversario', 'Celebrar su historia juntos'],
            ['Cumpleaños', 'Un regalo inolvidable'],
            ['Declaración de amor', 'Sorprender de verdad'],
            ['Porque sí', 'Recordarle cuánto importa'],
          ];
      html += renderTapStep(
        '¿Para qué ocasión es su película?',
        'Ajustamos la ambientación, la música y el cierre.',
        occasionOpts,
        state.occasion,
        'data-pick-occasion'
      );
    } else if (state.step === 2) {
      html += renderTapStep(b.stage.title, b.stage.sub, b.stage.options, state.stage, 'data-pick-stage');
    } else if (state.step === 3) {
      html += renderTapStep(b.s1.title, b.s1.sub, b.s1.options, state.scene1, 'data-pick-s1');
    } else if (state.step === 4) {
      html += renderTapStep(b.s2.title, b.s2.sub, b.s2.options, state.scene2, 'data-pick-s2');
    } else if (state.step === 5) {
      html += renderTapStep(b.s3.title, b.s3.sub, b.s3.options, state.scene3, 'data-pick-s3');
    } else if (state.step === 6) {
      html += renderTapStep(b.s4.title, b.s4.sub, b.s4.options, state.scene4, 'data-pick-s4');
    } else if (state.step === 7) {
      html += renderTapStep(
        '¿Qué sentimiento quieres dejar al final?',
        'Así afinamos el ritmo de la voz y la música.',
        [
          ['Lágrimas de emoción', 'Emoción de la buena, que llega al corazón'],
          ['Risas y ternura', 'Cercana, divertida y luminosa'],
          ['Orgullo y gratitud', 'Celebrar todo lo vivido'],
          ['Pura magia de cuento', 'Estilo película familiar clásica'],
        ],
        state.mood,
        'data-pick-mood'
      );
    } else if (state.step === 8) {
      const starrySub = state.branch === 'couple'
        ? 'Romántico y cinematográfico'
        : state.branch === 'kids'
          ? 'Mágico y cinematográfico'
          : 'Emotivo y cinematográfico';
      html += renderTapStep(
        '¿Qué ambiente visual prefieres?',
        'El escenario donde cobrarán vida sus personajes.',
        [
          ['Pueblo navideño iluminado', 'Luces doradas y plazas cálidas'],
          ['Sala acogedora con árbol', 'Hogar cálido, luces y Nochebuena'],
          ['Noche estrellada y luces', starrySub],
          ['Cuento clásico de castillo', 'Fantasía atemporal'],
        ],
        state.setting,
        'data-pick-setting'
      );
    } else if (state.step === 9) {
      const countOpts = state.branch !== 'couple'
        ? [
            ['1 protagonista (solo él/ella)', 'Incluido en el precio'],
            ['2 personas (incluidas)', 'Sin costo adicional'],
            ['3 personas (+1 extra)', state.branch === 'kids' ? 'Hermanos o familia pequeña' : 'Perfecto para familia pequeña'],
            ['4 personas (+2 extra)', 'Familia en escena'],
            ['5 o más personas (+3 extra)', 'Lo confirmamos contigo'],
          ]
        : [
            ['2 personas (incluidas)', 'Sin costo adicional'],
            ['3 personas (+1 extra)', 'Perfecto para familia pequeña'],
            ['4 personas (+2 extra)', 'Pareja + 2 hijos o familia'],
            ['5 o más personas (+3 extra)', 'Lo confirmamos contigo'],
          ];
      html += renderTapStep(
        '¿Cuántos protagonistas salen?',
        'Hasta 2 personas van incluidas. Cada persona adicional cuesta solo +$15.000 COP (+$6 USD).',
        countOpts,
        state.protagonistCount,
        'data-pick-count'
      );
    } else if (state.step === 10) {
      html += renderTapStep(
        '¿Sale una mascota? (¡Va GRATIS!)',
        'Si tienes perro, gato o mascota, la incluimos en las escenas.',
        [
          ['No por ahora', 'Solo personas'],
          ['Sí, nuestro perro', 'Pones su nombre en el siguiente paso'],
          ['Sí, nuestro gato', 'Pones su nombre en el siguiente paso'],
          ['Sí, otra mascota', 'Pones cuál en el siguiente paso'],
        ],
        state.pet,
        'data-pick-pet'
      );
    } else if (state.step === 11) {
      html += `
        <h1 class="quiz-title">¿Cómo se llaman los protagonistas?</h1>
        <p class="quiz-sub">Escríbelos tal como quieres que los diga la narradora, y si puedes pon edad aproximada${state.pet !== 'No por ahora' ? ' (incluye el nombre y color de tu mascota)' : ''}.</p>
        <div class="field-group">
          <label for="f-protagonists">Nombres (y edad aprox.)</label>
          <input id="f-protagonists" class="field-input" type="text" maxlength="120" placeholder="${state.branch === 'kids' ? 'Ej: Sofía (6 años) y su perrito Bruno' : state.branch === 'parents' ? 'Ej: Doña Rosa (68) y Carlos (34)' : 'Ej: Laura (29), Mateo (31) y nuestro perro Milo'}" value="${escapeHtml(state.protagonists)}" />
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Siguiente →</button>
        </div>
      `;
    } else if (state.step === 12) {
      const notePlaceholder = state.branch === 'kids'
        ? 'Ej: Ama los dinosaurios, siempre pide cuento antes de dormir...'
        : state.branch === 'parents'
          ? 'Ej: Su receta de buñuelos, las llamadas de todos los domingos...'
          : 'Ej: Se conocieron en Medellín en 2021, siempre bailan salsa en la cocina...';
      html += `
        <h1 class="quiz-title">¿Quieres sumar algún detalle propio? <span style="font-weight:400; color:var(--subtle);">(Opcional)</span></h1>
        <p class="quiz-sub">Una fecha, un apodo, un lugar o una anécdota cortita. Si prefieres no escribir, dale Saltar.</p>
        <div class="field-group">
          <label for="f-extra-note">Frase o recuerdo extra</label>
          <textarea id="f-extra-note" class="field-textarea" maxlength="400" placeholder="${notePlaceholder}">${escapeHtml(state.extraNote)}</textarea>
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Siguiente →</button>
          <button type="button" class="btn btn-secondary" id="quiz-skip-btn">Saltar</button>
        </div>
      `;
    } else if (state.step === 13) {
      const suggestions = b.titles(state.protagonists || 'Nosotros');
      html += `
        <h1 class="quiz-title">Elige el título para la portada</h1>
        <p class="quiz-sub">Toca una opción o escribe el tuyo.</p>
        <div class="chip-row" style="margin-bottom:14px;">
          ${suggestions.map((s) => `<button type="button" class="title-chip" data-title-chip="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
        </div>
        <div class="field-group">
          <label for="f-title">Título</label>
          <input id="f-title" class="field-input" type="text" maxlength="80" placeholder="${escapeHtml(suggestions[0])}" value="${escapeHtml(state.posterTitle)}" />
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Siguiente →</button>
        </div>
      `;
    } else if (state.step === 14) {
      html += `
        <h1 class="quiz-title">¿Qué dedicatoria va al final?</h1>
        <p class="quiz-sub">Toca una frase o escribe la tuya. Sale en pantalla al terminar la película.</p>
        <div class="chip-row" style="margin-bottom:14px;">
          ${b.dedications.map((d) => `<button type="button" class="title-chip" data-dedication-chip="${escapeHtml(d)}">${escapeHtml(d)}</button>`).join('')}
        </div>
        <div class="field-group">
          <label for="f-dedication">Dedicatoria final</label>
          <input id="f-dedication" class="field-input" type="text" maxlength="140" placeholder="${escapeHtml(b.dedications[0])}" value="${escapeHtml(state.dedication)}" />
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Subir foto para previa gratis →</button>
        </div>
      `;
    } else if (state.step === 15) {
      const displayTitle = state.posterTitle || (state.protagonists ? `La Historia de ${state.protagonists}` : 'Nuestra Película de Navidad');
      html += `
        <h1 class="quiz-title">Sube 1 o 2 fotos para tu previa gratis</h1>
        <p class="quiz-sub">Las comprimimos automáticamente para que suban rápido. Si prefieres, puedes saltar este paso y enviarlas por WhatsApp.</p>
        <div class="poster-preview">
          <img id="poster-preview-img" src="${choosePreviewImage()}" alt="Maqueta de portada" loading="eager" />
          <div class="poster-overlay">
            <div class="poster-top">Una película original · ${escapeHtml(state.occasion || 'Navidad')}</div>
            <div>
              <p class="poster-title">${escapeHtml(displayTitle)}</p>
              <p class="poster-sub">Incluye tu dedicatoria personalizada al final</p>
            </div>
          </div>
          <div class="poster-watermark"><span>${uploadedPhotos.length ? 'FOTO LISTA ✓' : 'VISTA PREVIA'}</span></div>
        </div>
        <div class="photo-picker-box">
          <span id="photo-status-txt">${uploadedPhotos.length ? `<strong>${uploadedPhotos.length} foto(s) lista(s)</strong> para enviar.` : 'Elige 1 o 2 fotos claras de los protagonistas.'}</span>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            ${uploadedPhotos.length ? 'Cambiar fotos' : 'Elegir fotos'}
            <input type="file" id="local-photo-input" accept="image/*" multiple style="display:none;" />
          </label>
        </div>
        <div class="privacy-note">
          Privacidad garantizada: tus fotos se usan solo para tu película y se eliminan <strong>48 horas después de entregar</strong>.
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Elegir duración y extras →</button>
        </div>
      `;
    } else if (state.step === 16) {
      const curr = getCurrency();
      const p = CONFIG.prices[curr];
      html += `
        <h1 class="quiz-title">Elige la duración y tus extras</h1>
        <p class="quiz-sub">Pago único, sin suscripciones. Primero recibes tu previa gratis por WhatsApp antes de pagar el 50%.</p>
        <div class="option-grid is-single" style="margin-bottom:18px;">
          ${['130', '200', '300'].map((k) => `
            <button type="button" class="option-card ${state.tier === k ? 'is-selected' : ''}" data-pick-tier="${k}" aria-pressed="${state.tier === k ? 'true' : 'false'}">
              <div>
                <strong>${CONFIG.tierLabels[k]}</strong>
                <span>${k === '300' ? 'El favorito: solo un poco más por 1 min entero extra' : k === '200' ? '9 a 11 escenas' : '6 a 8 escenas'}</span>
              </div>
              <strong style="color:var(--marke); white-space:nowrap;" data-q-tier-price="${k}">${formatMoney(p.base[k], curr)}</strong>
            </button>
          `).join('')}
        </div>
        <div class="field-group">
          <label id="f-extra-label" for="f-extra-people">Personas extra (+2): +${formatMoney(p.extraPerson, curr)} c/u</label>
          <select id="f-extra-people" class="field-input">
            ${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${state.extraPeople === n ? 'selected' : ''}>${n} persona(s) extra</option>`).join('')}
          </select>
        </div>
        <p style="font-weight:700; font-size:14.5px; margin:16px 0 8px;">Extras opcionales:</p>
        <div class="option-grid is-single">
          ${Object.keys(CONFIG.upsellLabels).map((k) => `
            <button type="button" class="option-card ${state.upsells[k] ? 'is-selected' : ''}" data-toggle-upsell="${k}" aria-pressed="${state.upsells[k] ? 'true' : 'false'}">
              <div><strong>${CONFIG.upsellLabels[k]}</strong><span data-q-upsell-status="${k}">${state.upsells[k] ? 'Agregado ✓' : 'Toca para agregar'}</span></div>
              <strong style="color:var(--marke); white-space:nowrap;" data-q-upsell-price="${k}">+${formatMoney(p.upsells[k], curr)}</strong>
            </button>
          `).join('')}
        </div>
        <div class="summary-box">
          <div class="summary-line"><span id="q-total-lbl">Total estimado (${curr})</span><span id="q-total-val">${formatMoney(calcTotal(curr), curr)}</span></div>
        </div>
        <div class="quiz-footer-actions">
          <button type="button" class="btn btn-primary" id="quiz-next-btn">Finalizar pedido →</button>
        </div>
      `;
    } else {
      const curr = getCurrency();
      const hasWebhook = Boolean(String(CONFIG.sheetWebhookUrl || '').trim());
      html += `
        <h1 class="quiz-title">¡Listo! Pide tu previa gratis</h1>
        <p class="quiz-sub">Tu código único es <strong>#${getOrderCode()}</strong>. Primero te enviamos la previa de sus personajes gratis por WhatsApp; si te encanta, reservas con el 50% (<strong><span id="q-half-val">${formatMoney(calcTotal(curr) / 2, curr)}</span></strong>) y el otro 50% solo cuando apruebes el guion y la muestra.</p>
        <div class="field-group">
          <label for="f-buyer">Tu nombre (para saludarte en WhatsApp)</label>
          <input id="f-buyer" class="field-input" type="text" maxlength="80" placeholder="Ej: Carlos Gómez" value="${escapeHtml(state.buyerName)}" />
        </div>
        <div class="summary-box">
          <div class="summary-line"><span>Código</span><strong>#${getOrderCode()}</strong></div>
          <div class="summary-line"><span>Para</span><strong>${escapeHtml(state.recipient || '-')}</strong></div>
          <div class="summary-line"><span>Ocasión</span><strong>${escapeHtml(state.occasion || 'Navidad')}</strong></div>
          <div class="summary-line"><span>Plan</span><strong>${CONFIG.tierLabels[state.tier]}</strong></div>
          <div class="summary-line"><span>Fotos adjuntas</span><strong>${uploadedPhotos.length ? `${uploadedPhotos.length} lista(s)` : 'Enviar por WhatsApp'}</strong></div>
          <div class="summary-line"><span id="q-total-lbl">Total (${curr})</span><span id="q-total-val">${formatMoney(calcTotal(curr), curr)}</span></div>
        </div>
        <div class="quiz-footer-actions">
          <a href="${buildWhatsAppUrl(false)}" class="btn btn-whatsapp btn-lg" id="wa-submit-btn">Enviar y pedir previa por WhatsApp →</a>
          <button type="button" class="btn btn-secondary btn-lg" id="copy-order-btn">Copiar resumen</button>
          ${CONFIG.paymentLink ? `<a href="${CONFIG.paymentLink}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-lg">Pagar con Bold / PSE</a>` : ''}
        </div>
        <div class="privacy-note">
          <strong>Pagos en Colombia y exterior:</strong> Nequi, Daviplata, Bancolombia, QR Bre-B, PSE, Link Bold en COP/USD y PayPal. Fotos borradas 48h tras entregar.
        </div>
      `;
    }

    root.innerHTML = html;
    bindEvents();
  }

  function saveTextFields() {
    const map = {
      'f-protagonists': 'protagonists',
      'f-extra-note': 'extraNote',
      'f-title': 'posterTitle',
      'f-dedication': 'dedication',
      'f-buyer': 'buyerName',
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) state[map[id]] = el.value.trim();
    });
    const extraEl = document.getElementById('f-extra-people');
    if (extraEl) {
      state.extraPeople = parseInt(extraEl.value, 10) || 0;
      syncCountLabelFromExtra(state.extraPeople);
    }
    saveState();
  }

  function bindEvents() {
    const back = document.getElementById('quiz-back-btn');
    if (back) back.addEventListener('click', () => { saveTextFields(); goToStep(state.step - 1); });
    const next = document.getElementById('quiz-next-btn');
    if (next) next.addEventListener('click', () => { saveTextFields(); goToStep(state.step + 1); });
    const skip = document.getElementById('quiz-skip-btn');
    if (skip) skip.addEventListener('click', () => { goToStep(state.step + 1); });

    const tapMap = [
      ['data-pick-recipient', (v) => { state.recipient = v; resetBranchFieldsIfChanged(getBranchForRecipient(v)); }],
      ['data-pick-occasion', (v) => { state.occasion = v; }],
      ['data-pick-stage', (v) => { state.stage = v; }],
      ['data-pick-s1', (v) => { state.scene1 = v; }],
      ['data-pick-s2', (v) => { state.scene2 = v; }],
      ['data-pick-s3', (v) => { state.scene3 = v; }],
      ['data-pick-s4', (v) => { state.scene4 = v; }],
      ['data-pick-mood', (v) => { state.mood = v; }],
      ['data-pick-setting', (v) => { state.setting = v; }],
      ['data-pick-count', (v) => {
        state.protagonistCount = v;
        state.extraPeople = v.startsWith('3') ? 1 : v.startsWith('4') ? 2 : v.startsWith('5') ? 3 : 0;
      }],
      ['data-pick-pet', (v) => { state.pet = v; }],
    ];
    tapMap.forEach(([attr, fn]) => {
      root.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.addEventListener('click', () => {
          fn(btn.getAttribute(attr));
          goToStep(state.step + 1);
        });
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
    root.querySelectorAll('[data-dedication-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const input = document.getElementById('f-dedication');
        if (input) input.value = chip.dataset.dedicationChip;
        state.dedication = chip.dataset.dedicationChip;
        saveState();
      });
    });

    const localPhotoInput = document.getElementById('local-photo-input');
    if (localPhotoInput) {
      localPhotoInput.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []).slice(0, 2);
        if (!files.length) return;
        const statusEl = document.getElementById('photo-status-txt');
        if (statusEl) statusEl.textContent = 'Optimizando fotos...';
        try {
          uploadedPhotos = await Promise.all(files.map((f) => compressImageFile(f)));
          const img = document.getElementById('poster-preview-img');
          if (img && uploadedPhotos[0]) img.src = uploadedPhotos[0].dataUrl;
          if (statusEl) statusEl.innerHTML = `<strong>${uploadedPhotos.length} foto(s) lista(s)</strong> (comprimidas para envío rápido).`;
        } catch (_) {
          if (statusEl) statusEl.textContent = 'No pudimos leer esa imagen; puedes enviarla por WhatsApp.';
        }
      });
    }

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
        syncCountLabelFromExtra(state.extraPeople);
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
        waBtn.href = buildWhatsAppUrl(false);
      });
    }

    if (waBtn && isRealWhatsAppConfigured()) {
      waBtn.addEventListener('click', async (e) => {
        saveTextFields();
        const hasWebhook = Boolean(String(CONFIG.sheetWebhookUrl || '').trim());
        if (!hasWebhook) {
          waBtn.href = buildWhatsAppUrl(false);
          return;
        }
        e.preventDefault();
        if (isSubmitting) return;
        isSubmitting = true;
        waBtn.setAttribute('aria-disabled', 'true');
        waBtn.textContent = 'Guardando pedido y fotos...';
        const saved = await sendOrderToSheetAndDrive();
        const target = buildWhatsAppUrl(saved);
        // Same-tab redirect avoids popup blockers in TikTok/IG in-app browsers
        window.location.href = target;
      });
    }

    const copyOrderBtn = document.getElementById('copy-order-btn');
    if (copyOrderBtn) {
      copyOrderBtn.addEventListener('click', async () => {
        const ok = await copyText(buildFullOrderText());
        copyOrderBtn.textContent = ok ? '¡Resumen copiado!' : 'Copia manual requerida';
        setTimeout(() => { copyOrderBtn.textContent = 'Copiar resumen'; }, 2000);
      });
    }
  }

  render();
}

/* ---------- Copy-to-Clipboard for Ad Studio ---------- */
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
