import { TEXTOS } from './textos.js';
const $ = s => document.querySelector(s), vista = $('#vista'), hoja = $('#hoja'), audio = $('#audio');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Datos: todo vive en este dispositivo ----------
const leer = (k, x) => { try { return JSON.parse(localStorage.getItem('cabala.' + k)) ?? x; } catch { return x; } };
const guardar = (k, v) => localStorage.setItem('cabala.' + k, JSON.stringify(v));
let hechos = leer('hechos', {}), ajustes = { ocultos: [], voz: '', velocidad: 0.95, manana: '06:30', noche: '21:30', ...leer('ajustes', {}) };
const base = new Promise((ok, mal) => {
  const r = indexedDB.open('cabala', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('notas', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
});
async function db(tienda, modo, f) {
  const t = (await base).transaction(tienda, modo);
  return new Promise((ok, mal) => { const r = f(t.objectStore(tienda)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mal(t.error); });
}
const todos = t => db(t, 'readonly', s => s.getAll()), poner = (t, v) => db(t, 'readwrite', s => s.put(v)), quitar = (t, id) => db(t, 'readwrite', s => s.delete(id));
let items = [], notas = [];

const CATS = { manana: 'Mañana', noche: 'Noche', ambos: 'Mañana y noche', meditacion: 'Meditaciones', perdon: 'Cartas del perdón', frecuencia: 'Frecuencia Divina', estudio: 'Estudio' };
const CURSOS = { academia: 'https://academia.cocreadores.com/home', frecuencia: 'https://www.pablovazquezkunz.com/products/frecuencia-divina/categories/2158357992' };
const en = (i, m) => i.cat === m || (i.cat === 'ambos' && (m === 'manana' || m === 'noche'));
const CLASES = { pdf: 'PDF', audio: 'Audio', enlace: 'Enlace' };

// ---------- Árbol de la Vida ----------
const SEF = [
  ['Kéter', 'Corona', 50, 8, 'La voluntad más alta, antes de cualquier pensamiento.', '¿Qué quiere de mí este día, más allá de mis planes?'],
  ['Jojmá', 'Sabiduría', 80, 24, 'El destello inicial, la idea que llega sin esfuerzo.', '¿Qué intuición he estado ignorando?'],
  ['Biná', 'Entendimiento', 20, 24, 'La capacidad de desarrollar y comprender el destello.', '¿Qué necesito pensar con calma antes de actuar?'],
  ['Jésed', 'Bondad', 80, 50, 'El impulso de dar sin medida.', '¿A quién puedo dar hoy algo sin esperar respuesta?'],
  ['Guevurá', 'Fuerza', 20, 50, 'El límite, la disciplina y el autocontrol.', '¿Dónde necesito poner hoy un límite sano?'],
  ['Tiféret', 'Belleza', 50, 64, 'La armonía entre dar y contener; la compasión.', '¿Qué parte de mí pide equilibrio?'],
  ['Nétzaj', 'Victoria', 80, 80, 'La constancia que vence los obstáculos.', '¿Qué quiero seguir haciendo aunque hoy me cueste?'],
  ['Hod', 'Esplendor', 20, 80, 'La humildad, el reconocimiento y la gratitud.', '¿Qué puedo agradecer o reconocer hoy?'],
  ['Yesod', 'Fundamento', 50, 94, 'El vínculo que une y transmite.', '¿Qué relación necesita hoy mi presencia?'],
  ['Maljut', 'Reino', 50, 118, 'El mundo concreto, donde lo espiritual se vuelve acción.', '¿Cómo se verá en mis actos lo que aprendí esta semana?']];
const LINEAS = [[0, 1], [0, 2], [0, 5], [1, 2], [1, 3], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5], [3, 6], [4, 5], [4, 7], [5, 6], [5, 7], [5, 8], [6, 7], [6, 8], [6, 9], [7, 8], [7, 9], [8, 9]];
const sefHoy = () => 3 + new Date().getDay();
let sefVista = null;
const arbol = () => `<svg class="arbol" viewBox="6 -2 88 130" role="group" aria-label="Árbol de la Vida. Toca una sefirá para leer su significado">
${LINEAS.map(([a, b]) => `<line x1="${SEF[a][2]}" y1="${SEF[a][3]}" x2="${SEF[b][2]}" y2="${SEF[b][3]}"/>`).join('')}
${SEF.map((s, i) => `<g data-sef="${i}" tabindex="0" role="button" aria-label="${s[0]}, ${s[1]}" class="${i === sefHoy() ? 'hoy' : ''} ${i === (sefVista ?? sefHoy()) ? 'ver' : ''}"><circle cx="${s[2]}" cy="${s[3]}" r="9.2"/><text x="${s[2]}" y="${s[3] + 1.5}">${s[0]}</text></g>`).join('')}</svg>`;

// ---------- Rutina ----------
const esManana = () => { const h = new Date().getHours(); return h >= 4 && h < 15; };
const PRACTICA = { id: 'repaso', titulo: 'Repaso del día y perdón', cuando: 'Tres preguntas en silencio', momento: 'noche', fuente: 'Guía escrita para esta aplicación',
  versos: ['Respira despacio. Recorre tu día desde ahora hacia la mañana.', '¿Qué hice hoy que me acercó a quien quiero ser? Agradécelo.', '¿Dónde reaccioné en vez de elegir? Míralo sin castigarte.', '¿A quién puedo soltar esta noche? Di su nombre, y di: te perdono, y me perdono.', 'Mañana empiezo de nuevo.'] };
const LECTURAS = [...TEXTOS, PRACTICA];
const deMomento = m => [
  ...LECTURAS.filter(t => (t.momento === m || t.momento === 'ambos') && !ajustes.ocultos.includes(m + ':' + t.id)).map(t => ({ clave: 't:' + t.id, titulo: t.titulo, sub: t.cuando })),
  ...items.filter(i => en(i, m)).map(i => ({ clave: 'i:' + i.id, titulo: i.titulo, sub: CLASES[i.clase] }))];
const marcado = (m, c, d = dia()) => !!hechos[d]?.[m]?.includes(c);
function marcar(m, c, si) {
  const h = (hechos[dia()] ??= {}); const l = new Set(h[m] || []);
  (si ?? !l.has(c)) ? l.add(c) : l.delete(c); h[m] = [...l]; guardar('hechos', hechos);
}
const listaRutina = m => { const l = deMomento(m); return l.length ? `<ul>${l.map(x => `<li><button class="check" data-check="${m}|${esc(x.clave)}" aria-pressed="${marcado(m, x.clave)}" aria-label="Hecho: ${esc(x.titulo)}"><i></i></button><button class="abrir" data-abrir="${esc(x.clave)}"><b>${esc(x.titulo)}</b><small>${esc(x.sub)}</small></button></li>`).join('')}</ul>` : '<p class="gris">No hay pasos aquí. Actívalos en Ajustes o agrega algo a esta categoría en la Biblioteca.</p>'; };
function semana() {
  const ds = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const fila = (m, n) => `<span>${n}</span>` + ds.map(d => { const s = hechos[dia(d)]?.[m]?.length; return `<i class="${s ? 'si' : ''}" role="img" aria-label="${s ? 'Hecha' : 'Sin marcar'}"></i>`; }).join('');
  return `<div class="semana"><span></span>${ds.map(d => `<span>${'DLMXJVS'[d.getDay()]}</span>`).join('')}${fila('manana', 'Mañana')}${fila('noche', 'Noche')}</div>`;
}

// ---------- Vistas ----------
let actual = 'hoy', filtro = 'todo';
const V = {
  hoy() {
    const i = sefVista ?? sefHoy(), s = SEF[i], m = esManana() ? ['manana', 'noche'] : ['noche', 'manana'];
    const nom = { manana: 'Oración de la mañana', noche: 'Oración de la noche' };
    return `<div class="campo"><div class="dentro hero"><div><h1>${esManana() ? 'Buenos días' : new Date().getHours() < 20 && new Date().getHours() >= 15 ? 'Buenas tardes' : 'Buenas noches'}</h1>
<p>${esc(new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()))}${i === sefHoy() ? `, día de ${s[0]}` : ''}</p><h2 style="margin-top:18px">${s[0]}, ${s[1].toLowerCase()}</h2><p>${s[4]}</p><p style="color:#fff">${s[5]}</p>
<div class="fila"><button class="borde" data-escribir="${i}">Escribir mi respuesta</button></div></div>${arbol()}</div></div>
${m.map(x => `<section class="banda"><h2>${nom[x]}</h2>${listaRutina(x)}<div class="fila"><button class="lleno" data-escuchar="${x}">Escuchar seguido</button></div></section>`).join('')}
<section class="banda"><h2>Tu semana</h2>${semana()}<p class="gris">Un círculo lleno es un día en que marcaste al menos un paso.</p><div class="fila"><button class="borde" data-ajustes>Ajustes y recordatorios</button></div></section>`;
  },
  biblioteca() {
    const l = items.filter(i => filtro === 'todo' || en(i, filtro)).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { numeric: true }));
    const ts = filtro === 'todo' ? LECTURAS : [];
    return `<div class="campo"><div class="dentro"><h1>Biblioteca</h1><p>Lo que agregas se guarda en este teléfono y no se envía a ningún lugar.</p><div class="fila"><button data-importar style="background:#fff;color:var(--campo);font-weight:600">Agregar PDFs o audios</button><button class="borde" data-enlace>Agregar enlace</button></div></div></div>
<section class="banda"><div class="chips">${Object.entries({ todo: 'Todo', ...CATS }).filter(([k]) => k !== 'ambos').map(([k, n]) => `<button data-filtro="${k}" aria-pressed="${k === filtro}">${n}</button>`).join('')}</div>
${l.length ? `<ul>${l.map(i => `<li><button class="abrir" data-abrir="i:${esc(i.id)}"><b>${esc(i.titulo)}</b><small>${CLASES[i.clase]}, ${CATS[i.cat]}</small></button><button data-editar="${esc(i.id)}" aria-label="Editar ${esc(i.titulo)}">Editar</button></li>`).join('')}</ul>`
        : `<h3>Aquí van tus materiales</h3><p>Descarga en la página del curso los PDFs y audios que tengan botón de descarga. Luego toca «Agregar PDFs o audios» y selecciónalos todos a la vez.</p>`}
<div class="fila">${filtro === 'frecuencia' ? '' : '<button class="borde" data-curso="academia">Abrir CoCreadores</button>'}${filtro === 'todo' || filtro === 'frecuencia' ? '<button class="borde" data-curso="frecuencia">Abrir Frecuencia Divina</button>' : ''}</div></section>
${ts.length ? `<section class="banda"><h2>Oraciones y Salmos</h2><ul>${ts.map(t => `<li><button class="abrir" data-abrir="t:${t.id}"><b>${t.titulo}</b><small>${t.cuando}</small></button></li>`).join('')}</ul></section>` : ''}`;
  },
  carro() {
    const q = cola[pos], ls = { manana: 'Mañana', noche: 'Noche', meditacion: 'Meditaciones', salmos: 'Salmos', audios: 'Mis audios', notas: 'Mis notas', frecuencia: 'Frecuencia Divina' };
    return `<div class="campo carro"><div class="dentro"><div class="suena"><p>${q ? `${pos + 1} de ${cola.length}` : 'Modo carro'}</p><h1>${q ? esc(q.titulo) : 'Elige qué escuchar'}</h1>${q ? '' : '<p>Conecta el Bluetooth y elige una lista antes de arrancar.</p>'}</div>
<div class="mandos"><button id="ant" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M5 5h3v14H5zM20 5v14L9 12z"/></svg></button><button id="play" aria-label="${sonando ? 'Pausar' : 'Reproducir'}"><svg viewBox="0 0 24 24"><path d="${sonando ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'}"/></svg></button><button id="sig" aria-label="Siguiente"><svg viewBox="0 0 24 24"><path d="M16 5h3v14h-3zM4 5v14l11-7z"/></svg></button></div>
<div class="listas">${Object.entries(ls).map(([k, n]) => `<button data-lista="${k}" aria-pressed="${k === listaActual}">${n}</button>`).join('')}</div></div></div>`;
  },
  diario() {
    const l = [...notas].sort((a, b) => b.fecha.localeCompare(a.fecha));
    return `<div class="campo"><div class="dentro"><h1>Diario</h1><p>Lo que aprendes y cómo lo vives.</p><div class="fila"><button data-nota="nota" style="background:#fff;color:var(--campo);font-weight:600">Escribir</button><button class="borde" data-nota="carta">Carta de perdón</button></div></div></div>
<section class="banda">${l.length ? `<ul>${l.map(n => `<li><button class="abrir" data-vernota="${esc(n.id)}"><b>${esc(n.titulo || 'Sin título')}</b><small>${esc(new Date(n.fecha).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }))}</small></button></li>`).join('')}</ul>` : '<h3>Tu primera nota</h3><p>Escribe una idea de la clase de hoy y una acción pequeña para aplicarla. En el carro puedes pedir que se lean tus notas.</p>'}</section>`;
  }
};
function pintar(arriba) {
  document.documentElement.classList.toggle('noche', !esManana());
  $('meta[name=theme-color]').content = esManana() ? '#1b4fc4' : '#3d1230';
  vista.innerHTML = V[actual]();
  document.querySelectorAll('nav button').forEach(b => b.dataset.ir === actual ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (arriba) scrollTo(0, 0);
}
let tAviso;
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), 4000); }
function abrirHoja(h) { hoja.innerHTML = h; if (!hoja.open) hoja.showModal(); hoja.scrollTop = 0; }

// ---------- Abrir materiales ----------
function abrir(clave) {
  const id = clave.slice(2);
  if (clave[0] === 't') {
    const t = LECTURAS.find(x => x.id === id);
    return abrirHoja(`<h2>${t.titulo}</h2><p class="gris">${t.cuando}</p><div class="lectura">${t.hebreo ? `<p class="hebreo" lang="he">${t.hebreo}</p><p class="fon">${t.fon}</p>` : ''}${t.versos.map(v => `<p>${esc(v)}</p>`).join('')}</div><p class="gris">${t.fuente}</p><div class="fila"><button class="lleno" data-oir="${esc(clave)}">Escuchar</button><button class="borde" data-cerrar>Cerrar</button></div>`);
  }
  const i = items.find(x => x.id === id); if (!i) return;
  if (i.clase === 'enlace') return void window.open(i.url, '_blank', 'noopener');
  if (i.clase === 'audio') { tocar([entrada(clave)], ''); return ir('carro'); }
  verPDF(i);
}
async function abrirDoc(i) {
  const p = await import('./lib/pdf.min.mjs'); p.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', document.baseURI).href;
  return p.getDocument({ data: await i.archivo.arrayBuffer(), isEvalSupported: false, standardFontDataUrl: new URL('lib/fuentes_pdf/', document.baseURI).href }).promise;
}
// Extrae el texto aquí mismo, en el teléfono. Omite el hebreo, que una voz en español no puede leer, y los números de página.
async function textoPDF(i, [desde, hasta] = []) {
  const doc = await abrirDoc(i), parrafos = []; let p = '';
  const cortar = () => { p = p.replace(/\s+/g, ' ').trim(); if (/[a-záéíóúñ]/i.test(p)) parrafos.push(p); p = ''; };
  try {
    for (let n = Math.max(1, desde || 1); n <= Math.min(doc.numPages, hasta || Infinity); n++) {
      let y = null, linea = '';
      const cerrar = () => { const l = linea.replace(/[\u0590-\u05FF\uFB1D-\uFB4F]+/g, ' ').trim(); linea = ''; if (!l || /^[-–\s]*\d+[-–\s]*$/.test(l)) return; p = /[a-záéíóúñ]-$/i.test(p) ? p.slice(0, -1) + l : p + ' ' + l; };
      for (const t of (await (await doc.getPage(n)).getTextContent()).items) {
        if (t.str?.trim()) { const y2 = t.transform[5], alto = t.height || 12; if (y !== null && Math.abs(y - y2) > alto * .5) { cerrar(); if (Math.abs(y - y2) > alto * 1.9) cortar(); } y = y2; }
        linea += t.str ?? ''; if (t.hasEOL) linea += ' ';
      }
      cerrar(); if (/[.!?:»”]$/.test(p.trim())) cortar();
    }
  } finally { doc.destroy(); }
  cortar(); return parrafos;
}
let pdfAbierto, enLector, turno = 0;
async function verPDF(i) {
  enLector = i; const yo = ++turno, caja = $('#paginas'); caja.innerHTML = '<p>Abriendo…</p>'; $('#tituloLector').textContent = i.titulo; $('#pagina').textContent = ''; $('#lector').hidden = false;
  try {
    const doc = await abrirDoc(i);
    if (yo !== turno) return doc.destroy();
    pdfAbierto = doc; caja.innerHTML = '';
    const v1 = (await doc.getPage(1)).getViewport({ scale: 1 }), clave = 'pag.' + i.id;
    const ver = new IntersectionObserver(es => es.forEach(async e => {
      const d = e.target;
      if (!e.isIntersecting) { d.replaceChildren(); d.dataset.ok = ''; return; }
      if (d.dataset.ok) return; d.dataset.ok = '1';
      try {
        const pg = await doc.getPage(+d.dataset.n), v = pg.getViewport({ scale: 1 }), ancho = d.clientWidth * Math.min(devicePixelRatio || 1, 2) * 1.3;
        d.style.aspectRatio = `${v.width}/${v.height}`; const c = document.createElement('canvas'), w = pg.getViewport({ scale: ancho / v.width }); c.width = w.width; c.height = w.height;
        await pg.render({ canvasContext: c.getContext('2d'), viewport: w }).promise; if (d.dataset.ok) d.replaceChildren(c);
      } catch (x) { if (yo === turno) console.error(x); }
    }), { root: caja, rootMargin: '800px 0px' });
    for (let n = 1; n <= doc.numPages; n++) { const d = document.createElement('div'); d.dataset.n = n; d.style.aspectRatio = `${v1.width}/${v1.height}`; caja.append(d); }
    const ini = Math.min(leer(clave, 1), doc.numPages); caja.children[ini - 1].scrollIntoView(); $('#pagina').textContent = `${ini} / ${doc.numPages}`;
    [...caja.children].forEach(d => ver.observe(d));
    caja.onscroll = () => { const y = caja.getBoundingClientRect().top + caja.clientHeight / 2; const d = [...caja.children].find(x => x.getBoundingClientRect().bottom >= y); if (d) { $('#pagina').textContent = `${d.dataset.n} / ${doc.numPages}`; guardar(clave, +d.dataset.n); } };
    cerrarVer = () => ver.disconnect();
  } catch (e) { if (yo === turno) { console.error(e); caja.innerHTML = '<p>No se pudo abrir este PDF. Puede estar dañado o protegido con contraseña.</p>'; } }
}
let cerrarVer = () => {};
function cerrarPDF() { turno++; cerrarVer(); cerrarVer = () => {}; $('#paginas').onscroll = null; $('#paginas').innerHTML = ''; pdfAbierto?.destroy(); pdfAbierto = null; $('#lector').hidden = true; }

// ---------- Importar ----------
const adivinar = n => { n = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const m = /manana|matutin|despertar/.test(n), o = /noche|nocturn|dormir/.test(n); return /frecuencia/.test(n) ? 'frecuencia' : m && o ? 'ambos' : /perdon/.test(n) ? 'perdon' : /medita/.test(n) ? 'meditacion' : o ? 'noche' : m ? 'manana' : 'estudio'; };
async function importar(fs) {
  let ok = 0, rep = 0, mal = 0;
  for (const f of fs) {
    const clase = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? 'pdf' : /^audio\//.test(f.type) || /\.(mp3|m4a|wav|ogg|aac)$/i.test(f.name) ? 'audio' : null;
    if (!clase) { mal++; continue; }
    let datos, huella;
    try { datos = await f.arrayBuffer(); huella = [...new Uint8Array(await crypto.subtle.digest('SHA-256', datos))].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { console.error(e); mal++; continue; }
    if (items.some(i => i.huella === huella)) { rep++; continue; }
    const titulo = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
    const it = { id: nuevoId(), clase, titulo, nombre: f.name, peso: f.size, huella, cat: filtro !== 'todo' ? filtro : adivinar(f.name), archivo: new Blob([datos], { type: f.type || (clase === 'pdf' ? 'application/pdf' : 'audio/mpeg') }) };
    try { await poner('items', it); items.push(it); ok++; } catch (e) { console.error(e); mal++; }
  }
  navigator.storage?.persist?.();
  aviso([ok && `${ok} ${ok === 1 ? 'agregado' : 'agregados'}`, rep && `${rep} ya ${rep === 1 ? 'estaba' : 'estaban'}`, mal && `${mal} no se ${mal === 1 ? 'pudo' : 'pudieron'} guardar`].filter(Boolean).join(', ')); pintar();
}
const opciones = c => Object.entries(CATS).map(([k, n]) => `<option value="${k}" ${k === c ? 'selected' : ''}>${n}</option>`).join('');
const camposPaginas = i => `<div id="rangos" data-cat="${i.cat}">${[['manana', 'Páginas que se leen en la mañana'], ['noche', 'Páginas que se leen en la noche'], ['todo', 'Páginas que se leen al tocar Escuchar en el PDF']].map(([m, n]) => `<fieldset data-r="${m}"><legend>${n}</legend>${[0, 1].map(k => `<label>${k ? 'Hasta' : 'Desde'}<input type="number" min="1" inputmode="numeric" id="r${m}${k}" name="r.${m}.${k}" placeholder="${k ? 'Última' : 'Primera'}" value="${i.rangos?.[m]?.[k] || ''}"></label>`).join('')}</fieldset>`).join('')}</div>`;
const formItem = i => abrirHoja(`<form data-form="item" data-id="${esc(i?.id || '')}"><h2>${i ? 'Editar' : 'Agregar enlace'}</h2>${i ? '' : '<p>Guarda la página de una oración, clase o meditación para abrirla con un toque.</p>'}<label>Nombre<input name="titulo" id="titulo" required value="${esc(i?.titulo)}"></label>${!i || i.clase === 'enlace' ? `<label>Dirección<input name="url" id="url" type="url" required placeholder="https://" value="${esc(i?.url)}"></label>` : ''}<label>Categoría<select name="cat" id="cat">${opciones(i?.cat || (filtro === 'todo' ? 'manana' : filtro))}</select></label>${i?.clase === 'pdf' ? camposPaginas(i) : ''}<p class="gris">Lo que pongas en Mañana o Noche aparece también en tu rutina.</p><div class="fila"><button class="lleno">Guardar</button><button type="button" class="borde" data-cerrar>Cancelar</button>${i ? `<button type="button" class="peligro" data-borraritem="${esc(i.id)}">Quitar</button>` : ''}</div></form>`);

// ---------- Diario ----------
const CARTA = 'Para:\n\nLo que pasó:\n\nLo que sentí:\n\nLo que aprendí de esto:\n\nLo que hoy decido soltar:\n\nLo que te deseo, y me deseo:\n';
const formNota = (n = {}) => abrirHoja(`<form data-form="nota" data-id="${esc(n.id || '')}"><h2>${n.id ? 'Editar' : 'Escribir'}</h2><label>Título<input name="titulo" id="ntitulo" value="${esc(n.titulo)}"></label><label>Texto<textarea name="texto" id="ntexto" required>${esc(n.texto)}</textarea></label><label class="opcion"><input type="checkbox" name="carro" id="ncarro" ${n.carro === false ? '' : 'checked'}>Leer en voz alta en el carro</label><div class="fila"><button class="lleno">Guardar</button><button type="button" class="borde" data-cerrar>Cancelar</button></div></form>`);

// ---------- Ajustes ----------
// Para el material del curso solo se usan voces que funcionan dentro del teléfono.
const local = () => { const v = voces().filter(x => x.localService === true); return v.find(x => x.voiceURI === ajustes.voz) || v.find(x => /es[-_](419|US|MX|CO)/i.test(x.lang)) || v[0]; };
const voces = () => speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang));
function verAjustes() {
  const pasos = m => LECTURAS.map(t => (t.momento === m || t.momento === 'ambos') ? `<label class="opcion"><input type="checkbox" data-paso="${m}:${t.id}" ${ajustes.ocultos.includes(m + ':' + t.id) ? '' : 'checked'}>${t.titulo}</label>` : '').join('');
  abrirHoja(`<h2>Ajustes</h2><h3 style="margin-top:18px">Recordatorios</h3><p>Elige las horas y agrega el archivo al calendario de tu teléfono. El calendario te avisará cada día.</p><label>Mañana<input type="time" id="hmanana" value="${ajustes.manana}"></label><label>Noche<input type="time" id="hnoche" value="${ajustes.noche}"></label><div class="fila"><button class="lleno" data-ics>Crear recordatorios</button></div>
<h3 style="margin-top:26px">Voz</h3><label>Voz<select id="voz"><option value="">Automática</option>${voces().map(v => `<option ${v.voiceURI === ajustes.voz ? 'selected' : ''} value="${esc(v.voiceURI)}">${esc(v.name)}</option>`).join('')}</select></label><label>Velocidad<select id="velocidad">${[[0.8, 'Pausada'], [0.95, 'Normal'], [1.15, 'Rápida']].map(([v, n]) => `<option value="${v}" ${v === ajustes.velocidad ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
<h3 style="margin-top:26px">Pasos de la mañana</h3>${pasos('manana')}<h3 style="margin-top:18px">Pasos de la noche</h3>${pasos('noche')}
<h3 style="margin-top:26px">Copia de seguridad</h3><p>Guarda tu diario, tu rutina y tus enlaces. Los PDFs y audios no se incluyen, así que conserva los originales.</p><div class="fila"><button class="borde" data-exportar>Guardar copia</button><button class="borde" data-restaurar>Restaurar copia</button></div><div class="fila"><button class="lleno" data-cerrar>Listo</button></div>`);
}
function bajar(nombre, texto, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
function ics() {
  const f = dia().replace(/-/g, ''), sello = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const ev = (k, n) => ['BEGIN:VEVENT', `UID:cabala-${k}@mi-cabala`, `DTSTAMP:${sello}`, `DTSTART:${f}T${ajustes[k].replace(':', '')}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', `SUMMARY:${n}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${n}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  bajar('recordatorios-cabala.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi Cabala//ES', ...ev('manana', 'Oración de la mañana'), ...ev('noche', 'Oración de la noche'), 'END:VCALENDAR', ''].join('\r\n'), 'text/calendar');
}
async function restaurar(f) {
  try {
    const d = JSON.parse(await f.text()); if (d.app !== 'mi-cabala') throw 0;
    for (const n of d.notas || []) await poner('notas', n);
    for (const i of d.enlaces || []) if (/^https?:/i.test(i.url)) await poner('items', { ...i, clase: 'enlace', cat: CATS[i.cat] ? i.cat : 'estudio' });
    hechos = { ...hechos, ...d.hechos }; ajustes = { ...ajustes, ...d.ajustes }; guardar('hechos', hechos); guardar('ajustes', ajustes); await cargar(); hoja.close(); aviso('Copia restaurada');
  } catch { aviso('Ese archivo no es una copia válida'); }
}

// ---------- Reproductor: audios y lectura en voz alta ----------
let cola = [], pos = 0, sonando = false, trozo = 0, listaActual = '', vez = 0, urlAudio, bloqueo;
function entrada(clave, momento) {
  const id = clave.slice(2);
  if (clave[0] === 't') { const t = LECTURAS.find(x => x.id === id); return { clave, momento, titulo: t.titulo, voz: [t.titulo, t.fon, ...t.versos].filter(Boolean) }; }
  if (clave[0] === 'n') { const n = notas.find(x => x.id === id); return { clave, titulo: n.titulo || 'Nota', voz: [n.titulo, ...n.texto.split(/\n+/)].filter(x => x?.trim()) }; }
  const i = items.find(x => x.id === id); if (i?.clase === 'pdf') return { clave, momento, titulo: i.titulo, pdf: i, rango: i.rangos?.[momento || 'todo'] };
  return i?.clase === 'audio' ? { clave, momento, titulo: i.titulo, archivo: i.archivo } : null;
}
// Frases cortas: algunos teléfonos cortan la voz en textos largos.
const partir = l => l.flatMap(t => t.match(/[^.;:!?]+[.;:!?]*\s*/g) || [t]).flatMap(t => t.match(/.{1,180}(\s|$)|.{1,180}/g) || []).map(t => t.trim()).filter(Boolean);
function lista(k) {
  if (k === 'manana' || k === 'noche') return deMomento(k).map(x => entrada(x.clave, k)).filter(Boolean);
  if (k === 'salmos') return TEXTOS.filter(t => /^s\d/.test(t.id)).map(t => entrada('t:' + t.id));
  if (k === 'notas') return notas.filter(n => n.carro !== false).sort((a, b) => b.fecha.localeCompare(a.fecha)).map(n => entrada('n:' + n.id));
  return items.filter(i => k === 'audios' ? i.clase === 'audio' : i.clase !== 'enlace' && en(i, k)).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { numeric: true })).map(i => entrada('i:' + i.id));
}
function empezarLista(k) {
  const l = lista(k);
  if (!l.length) return aviso(k === 'notas' ? 'Aún no tienes notas para leer. Escríbelas en Diario.' : 'Aún no hay audios aquí. Agrégalos en Biblioteca.');
  tocar(l, k); ir('carro');
}
function tocar(l, k) { callar(); cola = l; pos = 0; trozo = 0; listaActual = k; sonar(true); }
function callar() { vez++; sonando = false; speechSynthesis?.cancel(); audio.pause(); }
async function sonar(nuevo) {
  const q = cola[pos]; if (!q) return; callar(); const yo = vez; sonando = true; mantener();
  if (q.archivo) {
    if (nuevo || !audio.src) { if (urlAudio) URL.revokeObjectURL(urlAudio); audio.src = urlAudio = URL.createObjectURL(q.archivo); }
    audio.play().catch(e => { if (yo !== vez) return; sonando = false; console.error(e); aviso('No se pudo reproducir este audio'); refrescar(); });
  } else {
    if (q.pdf && !local()) { sonando = false; soltar(); refrescar(); return aviso('Para leer tus PDFs hace falta una voz en español instalada en el teléfono. Descárgala en los ajustes de Texto a voz de Android.'); }
    if (q.pdf && !q.partes) {
      aviso('Preparando la lectura…'); refrescar();
      let l = []; try { l = partir(await textoPDF(q.pdf, q.rango)); } catch (e) { console.error(e); }
      if (yo !== vez) return;
      if (!l.length) { aviso(`No hay texto que leer en «${q.titulo}». Puede ser un PDF escaneado.`); if (pos < cola.length - 1) { pos++; trozo = 0; return sonar(true); } sonando = false; soltar(); return refrescar(); }
      q.partes = l;
    }
    q.partes ??= partir(q.voz);
    const seguir = () => {
      if (yo !== vez) return; if (trozo >= q.partes.length) return terminar();
      const u = new SpeechSynthesisUtterance(q.partes[trozo]), v = voces(); u.voice = q.pdf ? local() : v.find(x => x.voiceURI === ajustes.voz) || v.find(x => /es[-_](419|US|MX|CO)/i.test(x.lang)) || v[0] || null; u.lang = u.voice?.lang || 'es-MX'; u.rate = ajustes.velocidad;
      u.onend = () => { if (yo === vez) { trozo++; seguir(); } };
      u.onerror = e => { if (yo !== vez) return; sonando = false; aviso('Tu teléfono no pudo leer en voz alta. Revisa la voz en Ajustes.'); refrescar(); };
      actualU = u; speechSynthesis.speak(u);
    }; seguir();
  }
  if ('mediaSession' in navigator) { navigator.mediaSession.metadata = new MediaMetadata({ title: q.titulo, artist: 'Mi Cábala', artwork: [{ src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png' }] }); }
  refrescar();
}
let actualU; // referencia viva: sin ella algunos navegadores pierden el evento de fin
function terminar() {
  const q = cola[pos]; if (q.momento) marcar(q.momento, q.clave, true);
  if (pos < cola.length - 1) { pos++; trozo = 0; sonar(true); } else { callar(); trozo = 0; audio.src && (audio.currentTime = 0); refrescar(); soltar(); }
}
function alternar() { if (!cola.length) return empezarLista(esManana() ? 'manana' : 'noche'); if (sonando) { callar(); soltar(); refrescar(); } else sonar(false); }
function saltar(n) { if (!cola.length) return; pos = Math.max(0, Math.min(cola.length - 1, pos + n)); trozo = 0; sonar(true); }
function refrescar() { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = sonando ? 'playing' : 'paused'; if (actual !== 'biblioteca' && actual !== 'diario') pintar(); }
async function mantener() { try { if (!bloqueo) { bloqueo = await navigator.wakeLock?.request('screen'); bloqueo?.addEventListener('release', () => bloqueo = null); } if (!sonando) soltar(); } catch {} }
function soltar() { bloqueo?.release(); bloqueo = null; }
audio.onended = () => sonando && terminar();
audio.onpause = () => { if (sonando && !audio.ended && cola[pos]?.archivo) { sonando = false; refrescar(); } };
if ('mediaSession' in navigator) for (const [a, f] of [['play', () => sonando || alternar()], ['pause', () => sonando && alternar()], ['previoustrack', () => saltar(-1)], ['nexttrack', () => saltar(1)]]) try { navigator.mediaSession.setActionHandler(a, f); } catch {}

// ---------- Eventos ----------
function ir(v) { actual = v; sefVista = null; pintar(true); }
document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-sef]'); if (!b) return; const d = b.dataset;
  if (d.ir) ir(d.ir);
  else if (d.sef) { sefVista = +d.sef; pintar(); $(`[data-sef="${d.sef}"]`)?.focus(); }
  else if (d.check) { const [m, c] = d.check.split('|'); marcar(m, c); const y = scrollY; pintar(); scrollTo(0, y); }
  else if (d.abrir) abrir(d.abrir);
  else if (d.escuchar) empezarLista(d.escuchar);
  else if (d.oir) { hoja.close(); tocar([entrada(d.oir)], ''); ir('carro'); }
  else if (d.lista) empezarLista(d.lista);
  else if (d.filtro) { filtro = d.filtro; pintar(); }
  else if ('importar' in d) $('#archivos').click();
  else if ('enlace' in d) formItem();
  else if (d.curso) window.open(CURSOS[d.curso], '_blank', 'noopener');
  else if (d.editar) formItem(items.find(i => i.id === d.editar));
  else if (d.borraritem) { const i = items.find(x => x.id === d.borraritem); if (confirm(`¿Quitar «${i.titulo}» de la aplicación?`)) { await quitar('items', i.id); items = items.filter(x => x !== i); hoja.close(); pintar(); } }
  else if (d.escribir) { const s = SEF[d.escribir]; formNota({ titulo: `${s[0]}: ${s[5]}` }); }
  else if (d.nota) formNota(d.nota === 'carta' ? { titulo: 'Carta de perdón', texto: CARTA, carro: false } : {});
  else if (d.vernota) { const n = notas.find(x => x.id === d.vernota); abrirHoja(`<h2>${esc(n.titulo || 'Sin título')}</h2><p class="nota">${esc(n.texto)}</p><div class="fila"><button class="lleno" data-oir="n:${esc(n.id)}">Escuchar</button><button class="borde" data-editarnota="${esc(n.id)}">Editar</button><button class="borde" data-cerrar>Cerrar</button><button class="peligro" data-borrarnota="${esc(n.id)}">Borrar</button></div>`); }
  else if (d.editarnota) formNota(notas.find(x => x.id === d.editarnota));
  else if (d.borrarnota) { if (confirm('¿Borrar esta nota? No se puede deshacer.')) { await quitar('notas', d.borrarnota); notas = notas.filter(n => n.id !== d.borrarnota); hoja.close(); pintar(); } }
  else if ('ajustes' in d) verAjustes();
  else if ('ics' in d) ics();
  else if ('exportar' in d) bajar(`mi-cabala-${dia()}.json`, JSON.stringify({ app: 'mi-cabala', notas, hechos, ajustes, enlaces: items.filter(i => i.clase === 'enlace') }, null, 1), 'application/json');
  else if ('restaurar' in d) $('#respaldo').click();
  else if ('cerrar' in d) { hoja.close(); pintar(); }
  else if (b.id === 'play') alternar(); else if (b.id === 'ant') saltar(-1); else if (b.id === 'sig') saltar(1);
  else if (b.id === 'cerrarLector') cerrarPDF();
  else if (b.id === 'oirLector') { const i = enLector; cerrarPDF(); tocar([entrada('i:' + i.id)], ''); ir('carro'); }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.sef) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } if (e.key === 'Escape' && !$('#lector').hidden) cerrarPDF(); });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), id = f.dataset.id;
  try {
    if (f.dataset.form === 'item') {
      if (v.url && !/^https?:\/\//i.test(v.url)) return aviso('La dirección debe empezar por https://');
      const rangos = {}; for (const k of Object.keys(v)) if (k.startsWith('r.')) { const [, m, n] = k.split('.'); (rangos[m] ??= [])[n] = +v[k] || null; delete v[k]; }
      if (Object.values(rangos).some(([a, b]) => a && b && a > b)) return aviso('La página inicial debe ir antes de la final');
      if (Object.keys(rangos).length) v.rangos = rangos;
      const it = { ...(items.find(i => i.id === id) || { id: nuevoId(), clase: 'enlace' }), ...v }; await poner('items', it); items = items.filter(i => i.id !== it.id).concat(it);
    } else {
      const n = { fecha: new Date().toISOString(), id: nuevoId(), ...notas.find(x => x.id === id), titulo: v.titulo.trim(), texto: v.texto, carro: 'carro' in v }; await poner('notas', n); notas = notas.filter(x => x.id !== n.id).concat(n);
    }
    hoja.close(); aviso('Guardado'); pintar();
  } catch (x) { console.error(x); aviso('No se pudo guardar. Revisa el espacio libre del teléfono.'); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'archivos') { const fs = [...t.files]; t.value = ''; if (fs.length) importar(fs); return; }
  if (t.id === 'respaldo') { const f = t.files[0]; t.value = ''; if (f) restaurar(f); return; }
  if (t.id === 'cat' && $('#rangos')) { $('#rangos').dataset.cat = t.value; return; }
  if (t.dataset.paso) ajustes.ocultos = t.checked ? ajustes.ocultos.filter(x => x !== t.dataset.paso) : [...ajustes.ocultos, t.dataset.paso];
  else if (t.id === 'voz') ajustes.voz = t.value; else if (t.id === 'velocidad') ajustes.velocidad = +t.value;
  else if (t.id === 'hmanana' && t.value) ajustes.manana = t.value; else if (t.id === 'hnoche' && t.value) ajustes.noche = t.value; else return;
  guardar('ajustes', ajustes);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (sonando) mantener(); if (actual === 'hoy' && !hoja.open) pintar(); } });
async function cargar() { [items, notas] = await Promise.all([todos('items'), todos('notas')]); pintar(); }
window.speechSynthesis?.getVoices(); // algunos teléfonos cargan las voces tras la primera consulta
pintar(); cargar().catch(e => { console.error(e); aviso('Este navegador no permite guardar datos. Prueba fuera del modo privado.'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
