// Pruebas de la página. Uso: node pruebas.mjs   (arma dist/ varias veces con configs de prueba)
// No necesita instalar nada. Si algo falla, dice qué y termina con error.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = dirname(fileURLToPath(import.meta.url));
let fallas = 0;
let total = 0;
const ok = (condicion, texto) => {
  total += 1;
  if (condicion) console.log(`  ✓ ${texto}`);
  else { fallas += 1; console.log(`  ✗ ${texto}`); }
};

// Copia el proyecto a una carpeta temporal, cambia config.json y arma.
const armar = (cambiar = (c) => c, env = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'chetenes-'));
  for (const n of ['build.mjs', 'site', 'CNAME']) if (existsSync(join(RAIZ, n))) cpSync(join(RAIZ, n), join(dir, n), { recursive: true });
  const config = cambiar(JSON.parse(readFileSync(join(RAIZ, 'config.json'), 'utf8')));
  writeFileSync(join(dir, 'config.json'), JSON.stringify(config, null, 2));
  try {
    execFileSync(process.execPath, ['build.mjs'], { cwd: dir, env: { ...process.env, BASE_PATH: '', SITIO_URL: '', ...env }, stdio: 'pipe' });
    const leer = (n) => readFileSync(join(dir, 'dist', n), 'utf8');
    return { dir, leer, existe: (n) => existsSync(join(dir, 'dist', n)), archivos: readdirSync(join(dir, 'dist')), error: null };
  } catch (e) {
    return { dir, error: String(e.stderr || e.message) };
  }
};
const limpiar = (r) => rmSync(r.dir, { recursive: true, force: true });
const sinEntidades = (t) => t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const textoVisible = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');

console.log('1. Armado con la config actual');
const a = armar();
ok(!a.error, 'arma sin errores');
const inicio = a.leer('index.html');
const paginas = a.archivos.filter((n) => n.endsWith('.html'));
const todo = paginas.map((n) => a.leer(n)).join('\n');
ok(!/COMPLETAR/.test(todo), 'no se imprime ningún COMPLETAR');
ok(!/\/api\//.test(todo + a.leer('robots.txt')), 'no quedan referencias al servidor viejo (/api/)');
ok(!/resguardo|compras protegidas|retiene|retenemos/i.test(textoVisible(todo).replace(/n[oi] retiene/gi, '')), 'no promete resguardo ni retención de plata');
ok(/no recibe ni guarda plata|no recibe, no guarda ni retiene plata/i.test(todo), 'aclara que chetenes no recibe ni guarda plata');
ok(paginas.every((n) => /http-equiv="Content-Security-Policy"/.test(a.leer(n))), 'todas las páginas tienen política de seguridad (CSP)');
ok(!/cafecito|mercadopago|mpago/i.test(inicio.replace(/STJ/g, '')), 'sin enlace de aportes, la sección de aportes no aparece');
ok(!a.existe('agradecimientos.html'), 'sin aportes no se arma la página de agradecimientos');
ok(!/colegas-titulo/.test(inicio), 'sin colegas con permiso, la sección Colegas no aparece');
ok(!/quien-titulo/.test(inicio), 'sin texto ni foto, "Quién está detrás" no aparece');
ok(/data-sin-conexion/.test(inicio) && !/data-conectado/.test(inicio), 'sin endpoint, el formulario avisa que no está conectado');
ok(/STJ-Manager/.test(inicio) && /Próximamente/.test(inicio), 'aparece el bloque de STJ-Manager con "Próximamente"');
ok(!/mailto:|@chetenes/.test(todo), 'sin correo confirmado, no se publica ninguna dirección de email');
ok(/\[email: pendiente\]/.test(a.leer('privacidad.html')), 'privacidad marca que falta el email de contacto');
ok(!/moderadores-titulo/.test(inicio), 'sin correo, la sección Moderadores no aparece');
ok(!/chetenes\.com/.test(todo), 'no se muestra chetenes.com: el dominio no está confirmado');
ok(/técnicos verificados/i.test(inicio), 'dice que publican los técnicos verificados');
ok(/foro/i.test(inicio), 'nombra el foro de ayuda');
ok(/mensajes/i.test(inicio), 'dice que el contacto es por mensajes adentro de la página');
ok(!/BIOS probados|chips y BIOS/i.test(todo), 'no promete BIOS para el arranque');
ok(a.existe('CNAME') && a.leer('CNAME').trim() === 'chetenes.com', 'CNAME con chetenes.com');
ok(a.existe('.nojekyll'), 'archivo .nojekyll (GitHub Pages no procesa la carpeta)');
for (const n of ['privacidad', 'terminos', 'reglas', 'aviso-legal', 'retiro', 'gracias', '404']) ok(a.existe(`${n}.html`), `existe ${n}.html`);
ok(/name="robots" content="noindex"/.test(a.leer('gracias.html')) && /noindex/.test(a.leer('404.html')), 'gracias y 404 no aparecen en buscadores');
ok(/Ley N° 25\.326/.test(a.leer('privacidad.html')) && /AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA/.test(a.leer('privacidad.html')), 'privacidad cita la Ley 25.326 y la leyenda de la AAIP');
ok(/aviso-borrador/.test(a.leer('privacidad.html')) && /aviso-borrador/.test(a.leer('terminos.html')), 'privacidad y términos dicen BORRADOR');

// Enlaces internos que apuntan a algo que existe
const internos = new Set();
for (const n of paginas) for (const m of a.leer(n).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) internos.add(m[1]);
const rotos = [...internos].filter((u) => {
  const p = u === '/' ? 'index.html' : u.slice(1);
  return !(a.existe(p) || a.existe(`${p}.html`));
});
ok(rotos.length === 0, `enlaces internos sanos${rotos.length ? ` (rotos: ${rotos.join(', ')})` : ''}`);

// Accesibilidad básica
const ids = new Set([...inicio.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const sinEtiqueta = [...inicio.matchAll(/<(input|select|textarea)\b[^>]*>/g)]
  .map((m) => m[0])
  .filter((t) => !/type="(hidden|submit)"/.test(t) && !/tabindex="-1"/.test(t))
  .filter((t) => { const id = (t.match(/\bid="([^"]+)"/) || [])[1]; return !id || !new RegExp(`for="${id}"`).test(inicio) && !/aria-label/.test(t) && !/<label class="opcion/.test(inicio); });
ok(sinEtiqueta.length === 0, 'todos los campos tienen etiqueta');
const imgs = [...todo.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
ok(imgs.every((t) => /\balt="/.test(t)), 'todas las imágenes tienen texto alternativo');
ok(paginas.every((n) => /<html lang="es-AR">/.test(a.leer(n))), 'idioma declarado (es-AR)');
ok(paginas.every((n) => (a.leer(n).match(/<h1\b/g) || []).length === 1), 'cada página tiene un solo título principal (h1)');
const describe = [...inicio.matchAll(/aria-(?:describedby|labelledby)="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/));
ok(describe.every((id) => ids.has(id)), 'las referencias aria apuntan a elementos que existen');

// Peso
const peso = a.archivos.reduce((s, n) => s + (n.endsWith('.html') || n.endsWith('.css') || n.endsWith('.js') ? readFileSync(join(a.dir, 'dist', n)).length : 0), 0);
ok(inicio.length < 60_000, `index.html liviano (${Math.round(inicio.length / 1024)} KB)`);
ok(peso < 250_000, `HTML + CSS + JS suman ${Math.round(peso / 1024)} KB`);
ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(todo) && !/\sstyle="/.test(todo) && !/\son[a-z]+="/.test(todo), 'sin código ni estilos sueltos en el HTML (la CSP los bloquearía)');
limpiar(a);

console.log('2. GitHub Pages sin dominio propio (carpeta /chetenes-web)');
const b = armar((c) => c, { BASE_PATH: '/chetenes-web', SITIO_URL: 'https://ruartegustavoandres.github.io/chetenes-web' });
ok(!b.error, 'arma sin errores');
const inicioB = b.leer('index.html');
ok(!/(?:href|src|action)="\/(?!chetenes-web\/|\/)/.test(inicioB), 'todas las rutas internas llevan /chetenes-web');
ok(/url\("\/chetenes-web\/fuentes\//.test(b.leer(b.archivos.find((n) => /^estilos\..*\.css$/.test(n)))), 'las tipografías se cargan desde /chetenes-web');
ok(/<link rel="canonical" href="https:\/\/ruartegustavoandres\.github\.io\/chetenes-web\/">/.test(inicioB), 'la dirección canónica es la de GitHub Pages');
limpiar(b);

console.log('3. Lista de espera conectada');
const url = 'https://script.google.com/macros/s/AKfycbPRUEBA_123-abc/exec';
const c1 = armar((c) => ({ ...c, lista_espera: { ...c.lista_espera, endpoint: url } }));
ok(c1.error && /Ley 25\.326/.test(c1.error), 'no deja conectarla si faltan los datos del responsable');
const completo = (c) => ({
  ...c,
  lista_espera: { ...c.lista_espera, endpoint: url },
  responsable: { ...c.responsable, nombre: 'Prueba SA', cuit: '20-00000000-0', domicilio: 'Calle 1' },
  contacto: { ...c.contacto, email: 'prueba@example.com' },
});
const c2 = armar(completo);
ok(!c2.error, 'con los datos completos, arma');
const inicioC = c2.error ? '' : c2.leer('index.html');
ok(inicioC.includes(`action="${url}"`) && /data-conectado/.test(inicioC), 'el formulario manda a Apps Script');
ok(/connect-src 'self' https:\/\/script\.google\.com https:\/\/script\.googleusercontent\.com/.test(sinEntidades(inicioC)), 'la CSP deja conectar solo con Google Apps Script');
ok(/moderadores-titulo/.test(inicioC) && /mailto:prueba@example\.com/.test(inicioC), 'con correo aparecen Moderadores y el email');
const sinCorreo = armar((c) => ({ ...completo(c), contacto: { ...c.contacto, email: '' } }));
ok(sinCorreo.error && /contacto\.email/.test(sinCorreo.error), 'no deja conectarla sin un correo para pedir la baja');
limpiar(sinCorreo);
ok(/Prueba SA/.test(c2.error ? '' : c2.leer('privacidad.html')), 'privacidad muestra al responsable');
if (!c2.error) limpiar(c2);
limpiar(c1);
const c3 = armar((c) => ({ ...completo(c), lista_espera: { ...c.lista_espera, endpoint: 'https://ejemplo.com/robar' } }));
ok(Boolean(c3.error), 'rechaza un endpoint que no sea de Apps Script');
limpiar(c3);

console.log('4. Aportes, colegas y "Quién está detrás"');
const d = armar((c) => ({ ...c, aportes: { ...c.aportes, cafecito_url: 'https://cafecito.app/prueba' } }));
ok(!d.error && /https:\/\/cafecito\.app\/prueba/.test(d.leer('index.html')) && d.existe('agradecimientos.html'), 'con link de Cafecito aparece el botón y la página de agradecimientos');
if (!d.error) limpiar(d);
const e = armar((c) => ({ ...c, aportes: { ...c.aportes, cafecito_url: 'https://cafecito-falso.com/x' } }));
ok(Boolean(e.error), 'rechaza un enlace de aportes que no sea de Cafecito o Mercado Pago');
limpiar(e);
const colega = (permiso) => (c) => ({ ...c, colegas: { ...c.colegas, lista: [{ nombre: 'Colega de prueba', descripcion: 'Enseña a reparar.', url: 'https://example.com/canal', permiso }] } });
const sinPermiso = armar(colega(false));
ok(!sinPermiso.error && !/example\.com\/canal/.test(sinPermiso.leer('index.html')), 'no se publica el enlace de un colega sin permiso');
if (!sinPermiso.error) limpiar(sinPermiso);
const f = armar(colega(true));
ok(!f.error && /colegas-titulo/.test(f.leer('index.html')) && /example\.com\/canal/.test(f.leer('index.html')), 'con permiso, el colega aparece');
if (!f.error) limpiar(f);
const g = armar((c) => ({ ...c, quien: { ...c.quien, parrafos: ['Hola'], foto: 'og.jpg' } }));
ok(!g.error && /quien-titulo/.test(g.leer('index.html')), 'con texto y foto aparece "Quién está detrás"');
if (!g.error) limpiar(g);

console.log(`\n${total - fallas} de ${total} pruebas pasaron.`);
if (fallas) process.exit(1);
