// Arma la página estática en dist/ a partir de config.json y site/, lista para GitHub Pages.
// Uso: node build.mjs   (no necesita instalar nada: solo Node 20 o más nuevo)
//
// Variables opcionales (las pone sola la Action de GitHub Pages):
//   SITIO_URL   dirección pública, por ejemplo https://ruartegustavoandres.github.io/chetenes-web
//   BASE_PATH   carpeta donde vive la página, por ejemplo /chetenes-web (vacío con dominio propio)
//
// Mini-plantillas que entienden los archivos de site/:
//   {{ruta.al.valor}}            texto de config.json (escapado, seguro)
//   {{url ruta}}                 un enlace (solo https:, http:, mailto:, tel: o rutas internas)
//   {{json ruta}}                el valor como JSON, para atributos data-*
//   {{#cada ruta}}...{{/cada}}   repite el bloque por cada elemento de una lista
//       adentro: {{.}} es el elemento, {{.campo}} un campo, {{@n}} el número (1, 2, 3...)
//   {{#si ruta}}...{{sino}}...{{/si}}   muestra el bloque si el valor existe y no está vacío

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = dirname(fileURLToPath(import.meta.url));
const SITE = join(RAIZ, 'site');
const DIST = join(RAIZ, 'dist');

// ---------- plantillas ----------
const escapar = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const crudo = (html) => ({ __crudo: html });

function analizar(fuente, archivo) {
  const raiz = { hijos: [] };
  const pila = [raiz];
  const re = /\{\{\s*([^}]+?)\s*\}\}/g;
  let ultimo = 0;
  let m;
  const actual = () => pila[pila.length - 1];
  // Dentro de un {{#si}}, después de {{sino}} todo va a la rama "sino".
  const destino = () => (actual().enSino ? actual().sino : actual().hijos);
  while ((m = re.exec(fuente))) {
    if (m.index > ultimo) destino().push({ tipo: 'texto', valor: fuente.slice(ultimo, m.index) });
    ultimo = re.lastIndex;
    const expr = m[1];
    if (expr.startsWith('#cada ') || expr.startsWith('#si ')) {
      const [cmd, ruta] = expr.slice(1).split(/\s+/);
      const nodo = { tipo: cmd, ruta, hijos: [], sino: null };
      destino().push(nodo);
      pila.push(nodo);
    } else if (expr === 'sino') {
      const nodo = actual();
      if (nodo.tipo !== 'si') throw new Error(`${archivo}: {{sino}} fuera de un {{#si}}`);
      nodo.sino = [];
      nodo.enSino = true;
    } else if (expr === '/cada' || expr === '/si') {
      const nodo = pila.pop();
      if (!nodo || nodo === raiz || nodo.tipo !== expr.slice(1)) throw new Error(`${archivo}: cierre {{${expr}}} sin apertura`);
    } else {
      destino().push({ tipo: 'var', expr });
    }
  }
  if (ultimo < fuente.length) destino().push({ tipo: 'texto', valor: fuente.slice(ultimo) });
  if (pila.length !== 1) throw new Error(`${archivo}: falta cerrar {{#${pila[pila.length - 1].tipo}}}`);
  return raiz.hijos;
}

function buscar(ruta, ambitos, archivo, obligatorio = true) {
  if (ruta === '.') return ambitos[0].item;
  if (ruta === '@n') return ambitos[0].n;
  const local = ruta.startsWith('.');
  const partes = (local ? ruta.slice(1) : ruta).split('.');
  let valor = local ? ambitos[0].item : ambitos[ambitos.length - 1].item;
  for (const p of partes) {
    if (valor == null) break;
    valor = valor[/^\d+$/.test(p) ? Number(p) : p];
  }
  if (valor === undefined && obligatorio) throw new Error(`${archivo}: no existe "${ruta}" en config.json`);
  return valor;
}

const lleno = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

function urlSegura(v, archivo) {
  const s = String(v ?? '').trim();
  if (!s) throw new Error(`${archivo}: falta un enlace (¿completaste contacto.email en config.json?)`);
  if (/^(https?:|mailto:|tel:)/i.test(s) || /^\/(?!\/)/.test(s) || s.startsWith('#')) return s;
  throw new Error(`${archivo}: enlace no permitido "${s}" (usá https://, mailto:, tel: o una ruta que empiece con /)`);
}

function renderizar(nodos, ambitos, archivo) {
  let salida = '';
  for (const n of nodos) {
    if (n.tipo === 'texto') salida += n.valor;
    else if (n.tipo === 'var') {
      const [modo, ruta] = n.expr.includes(' ') ? n.expr.split(/\s+/) : ['', n.expr];
      const v = buscar(ruta, ambitos, archivo);
      if (modo === 'json') salida += escapar(JSON.stringify(v));
      else if (modo === 'url') salida += escapar(urlSegura(v, archivo));
      else if (modo) throw new Error(`${archivo}: no conozco "{{${n.expr}}}"`);
      else if (v && typeof v === 'object' && '__crudo' in v) salida += v.__crudo;
      else if (typeof v === 'object') throw new Error(`${archivo}: "${ruta}" es una lista u objeto; usá {{#cada}}`);
      else salida += escapar(v);
    } else if (n.tipo === 'cada') {
      const lista = buscar(n.ruta, ambitos, archivo);
      if (!Array.isArray(lista)) throw new Error(`${archivo}: "${n.ruta}" no es una lista`);
      lista.forEach((item, i) => {
        salida += renderizar(n.hijos, [{ item, n: i + 1 }, ...ambitos], archivo);
      });
    } else if (n.tipo === 'si') {
      const v = buscar(n.ruta, ambitos, archivo, false);
      if (lleno(v)) salida += renderizar(n.hijos, ambitos, archivo);
      else if (n.sino) salida += renderizar(n.sino, ambitos, archivo);
    }
  }
  return salida;
}

const plantilla = (ruta, datos) => {
  const archivo = ruta.replace(RAIZ + '/', '');
  return renderizar(analizar(readFileSync(ruta, 'utf8'), archivo), [{ item: datos }], archivo);
};

// ---------- datos ----------
const config = JSON.parse(readFileSync(join(RAIZ, 'config.json'), 'utf8'));
for (const clave of ['sitio', 'contacto', 'responsable', 'secciones', 'paginas', 'lista_espera']) {
  if (!config[clave]) throw new Error(`config.json: falta "${clave}"`);
}
const avisos = [];

// Lo que todavía dice COMPLETAR no se imprime: queda vacío y se avisa.
const pendiente = (v) => typeof v === 'string' && /^\s*COMPLETAR/i.test(v);
for (const [clave, valor] of Object.entries(config.responsable)) {
  if (pendiente(valor)) {
    config.responsable[clave] = '';
    avisos.push(`responsable.${clave} dice COMPLETAR: no se imprime.`);
  }
}

if (pendiente(config.contacto.email)) config.contacto.email = '';
if (!config.contacto.email) avisos.push('contacto.email está vacío: no se publica ningún correo y no aparece la sección Moderadores.');

// Dirección pública y carpeta base (GitHub Pages sin dominio propio usa /chetenes-web)
const BASE = (process.env.BASE_PATH ?? '').replace(/\/+$/, '');
if (BASE && !/^\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(BASE)) throw new Error(`BASE_PATH no válido: "${BASE}"`);
const base = (process.env.SITIO_URL || config.sitio.url).replace(/\/+$/, '');
if (!/^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(base)) throw new Error(`La dirección del sitio tiene que empezar con https:// ("${base}")`);
config.sitio.url = base;

// Lista de espera: solo una dirección de Google Apps Script
const endpoint = String(config.lista_espera.endpoint || '').trim();
if (endpoint && !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)) {
  throw new Error('lista_espera.endpoint tiene que ser la dirección /exec de tu Apps Script (https://script.google.com/macros/s/.../exec).');
}
const faltanDatos = ['nombre', 'cuit', 'domicilio'].filter((c) => !config.responsable[c]).map((c) => `responsable.${c}`);
if (!config.contacto.email) faltanDatos.push('contacto.email');
if (endpoint && faltanDatos.length) {
  throw new Error(
    `Antes de conectar la lista de espera completá ${faltanDatos.join(', ')} en config.json: la Ley 25.326 pide decir quién guarda los datos y cómo pedir que se borren.`,
  );
}
if (!endpoint) avisos.push('lista_espera.endpoint está vacío: el formulario se ve pero avisa que todavía no está conectado.');

// Aportes: solo enlaces de Cafecito o Mercado Pago
const enlaceAporte = (url, patron, nombre) => {
  const s = String(url || '').trim();
  if (!s) return '';
  if (!patron.test(s)) throw new Error(`aportes.${nombre} no parece un enlace válido ("${s}").`);
  return s;
};
const cafecito = enlaceAporte(config.aportes?.cafecito_url, /^https:\/\/cafecito\.app\/[A-Za-z0-9_.-]+\/?$/, 'cafecito_url');
const mercadopago = enlaceAporte(
  config.aportes?.mercadopago_url,
  /^https:\/\/(mpago\.la|link\.mercadopago\.com\.ar|www\.mercadopago\.com\.ar)\/[A-Za-z0-9_./?=&-]+$/,
  'mercadopago_url',
);
const aportesActivo = Boolean(cafecito || mercadopago);

const colegasVisibles = (config.colegas?.lista ?? []).filter((c) => c.permiso === true && c.url);
const quienVisible = Boolean(config.quien?.mostrar && config.quien?.parrafos?.length && config.quien?.foto);
if (config.quien?.mostrar && !quienVisible) avisos.push('"Quién está detrás" no aparece: faltan los párrafos o la foto en config.json (quien).');
if (config.stj_manager?.url && !/^https:\/\//.test(config.stj_manager.url)) throw new Error('stj_manager.url tiene que empezar con https://');
for (const f of [config.quien?.foto, config.ejemplo?.foto]) {
  if (f && !existsSync(join(SITE, 'publico', f))) throw new Error(`Falta la foto site/publico/${f}`);
}

const visible = {
  quien: quienVisible,
  colegas: colegasVisibles.length > 0,
  aportes: aportesActivo,
  moderadores: Boolean(config.contacto.email), // el botón abre un correo
};
const secciones = config.secciones.filter((s) => visible[s] !== false);

const masLargo = (lista) => lista.reduce((a, b) => (b.length > a.length ? b : a), '');
const mail = config.contacto.email;
const mailto = (asunto) => (mail ? `mailto:${mail}?subject=${encodeURIComponent(asunto)}` : '');

const datos = {
  ...config,
  anio: String(new Date().getFullYear()),
  derivados: {
    ejemplo_mas_largo: masLargo(config.portada?.ejemplos ?? ['']),
    whatsapp_url: config.contacto.whatsapp
      ? `https://wa.me/${String(config.contacto.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(config.contacto.whatsapp_texto || '')}`
      : '',
    email_url: mail ? `mailto:${mail}` : '',
    email_enlace: crudo(
      mail
        ? `<a href="${escapar(urlSegura(`mailto:${mail}`, 'config.json'))}">${escapar(mail)}</a>`
        : '<span class="pendiente">[email: pendiente]</span>',
    ),
    horario: mail || config.contacto.whatsapp ? config.contacto.horario : '', // sin un contacto, el horario no dice nada
    moderar_url: mailto(config.moderadores?.asunto || 'Quiero moderar'),
    enlace_url: mailto(config.colegas?.asunto || 'Quiero sumar mi enlace'),
    compartir_url: `https://wa.me/?text=${encodeURIComponent(
      `${config.portada?.pregunta ?? 'Che, tenés'}...? Placas y chips entre técnicos, con foro de ayuda. Anotate en ${base}`,
    )}`,
    endpoint,
    formulario_action: endpoint || '#sumate',
    colegas_visibles: colegasVisibles,
    cafecito_url: cafecito,
    mercadopago_url: mercadopago,
    aportes_activo: aportesActivo ? 'si' : '',
    stj_proximamente: config.stj_manager?.url ? '' : 'si',
    registro_aaip: config.responsable.registro_aaip,
  },
};

// ---------- salida ----------
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

// Recursos con huella en el nombre: el navegador los puede guardar sin riesgo de ver una versión vieja.
const huella = (contenido) => createHash('sha256').update(contenido).digest('hex').slice(0, 10);
const conBase = (texto) =>
  texto
    .replace(/\b(href|src|action)="\/(?!\/)/g, `$1="${BASE}/`)
    .replace(/url\("\/(?!\/)/g, `url("${BASE}/`);
const recursos = {};
for (const [clave, archivo] of [['css', 'estilos.css'], ['js', 'app.js']]) {
  let contenido = readFileSync(join(SITE, archivo), 'utf8');
  if (clave === 'css') contenido = conBase(contenido);
  const nombre = archivo.replace(/\.(\w+)$/, `.${huella(contenido)}.$1`);
  writeFileSync(join(DIST, nombre), contenido);
  recursos[clave] = nombre;
}
datos.recursos = recursos;

cpSync(join(SITE, 'publico'), DIST, { recursive: true });
writeFileSync(join(DIST, '.nojekyll'), '');
if (existsSync(join(RAIZ, 'CNAME'))) cpSync(join(RAIZ, 'CNAME'), join(DIST, 'CNAME'));

// Política de seguridad del contenido: qué puede cargar la página y adónde puede mandar datos.
const destinos = endpoint ? ' https://script.google.com https://script.googleusercontent.com' : '';
datos.csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self'${destinos}`,
  `form-action 'self'${destinos}`,
  "base-uri 'none'",
  "object-src 'none'",
].join('; ');

const pagina = (cuerpoHtml, meta) =>
  conBase(plantilla(join(SITE, 'plantilla.html'), { ...datos, pagina: meta, contenido: crudo(cuerpoHtml) }));

// Inicio: las secciones en el orden de config.secciones (las que no tienen contenido se saltean)
const partes = secciones.map((nombre) => {
  const ruta = join(SITE, 'secciones', `${nombre}.html`);
  if (!existsSync(ruta)) throw new Error(`config.json pide la sección "${nombre}" pero no existe site/secciones/${nombre}.html`);
  return plantilla(ruta, datos);
});
writeFileSync(
  join(DIST, 'index.html'),
  pagina(partes.join('\n'), {
    titulo: config.sitio.titulo,
    descripcion: config.sitio.descripcion,
    url: `${base}/`,
    clase: 'inicio',
    indexar: 'si',
  }),
);

// Páginas sueltas: site/paginas/NOMBRE.html -> dist/NOMBRE.html
const titulos = {
  privacidad: config.paginas.privacidad_titulo,
  terminos: config.paginas.terminos_titulo,
  reglas: config.paginas.reglas_titulo,
  'aviso-legal': config.paginas.aviso_legal_titulo,
  retiro: config.paginas.retiro_titulo,
  agradecimientos: config.paginas.agradecimientos_titulo,
  gracias: config.paginas.gracias_titulo,
  404: config.paginas.no_encontrada_titulo,
};
const sinIndexar = new Set(['gracias', '404']);
const publicadas = ['/'];
for (const archivo of readdirSync(join(SITE, 'paginas')).sort()) {
  if (extname(archivo) !== '.html') continue;
  const nombre = archivo.replace(/\.html$/, '');
  if (nombre === 'agradecimientos' && !aportesActivo) continue;
  const cuerpo = plantilla(join(SITE, 'paginas', archivo), datos);
  const titulo = titulos[nombre] ?? nombre;
  writeFileSync(
    join(DIST, archivo),
    pagina(cuerpo, {
      titulo: `${titulo} | ${config.sitio.nombre}`,
      descripcion: config.sitio.descripcion,
      url: `${base}/${nombre === '404' ? '' : nombre}`,
      clase: `interna ${nombre === '404' ? 'no-encontrada' : nombre}`,
      indexar: sinIndexar.has(nombre) ? '' : 'si',
    }),
  );
  if (!sinIndexar.has(nombre)) publicadas.push(`/${nombre}`);
}

writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicadas
    .map((u) => `  <url><loc>${base}${u}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);

const recorrer = (dir) =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? recorrer(join(dir, n)) : [join(dir, n)]));
const total = recorrer(DIST).reduce((suma, ruta) => suma + statSync(ruta).size, 0);

for (const aviso of avisos) console.warn(`Aviso: ${aviso}`);
console.log(
  `Listo: dist/ armado (${secciones.length} secciones, ${publicadas.length} páginas indexables, ${(total / 1024).toFixed(0)} KB). Dirección: ${base}/`,
);
