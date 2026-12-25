// chetenes: comportamiento de la página. Sin librerías.
// Todo es mejora progresiva: sin JavaScript, la página y el formulario igual funcionan.
(() => {
  'use strict';

  const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, raiz = document) => raiz.querySelector(sel);

  // ---------- 1. Portada: "Che, tenés...?" se escribe con ejemplos reales ----------
  const destino = $('[data-escribir]');
  if (destino && !reducirMovimiento) {
    let ejemplos = [];
    try { ejemplos = JSON.parse(destino.dataset.ejemplos || '[]'); } catch { ejemplos = []; }
    if (ejemplos.length > 1) {
      let indice = 0;
      let pausado = false;
      const espera = (ms) => new Promise((r) => setTimeout(r, ms));
      const esperarVisible = async () => { while (pausado) await espera(400); };
      document.addEventListener('visibilitychange', () => { pausado = document.hidden; });
      destino.parentElement.classList.add('escribiendo');

      const ciclo = async () => {
        for (;;) {
          await espera(2200);
          await esperarVisible();
          const actual = destino.textContent;
          for (let i = actual.length; i >= 0; i -= 1) {
            destino.textContent = actual.slice(0, i);
            await espera(24);
          }
          indice = (indice + 1) % ejemplos.length;
          const siguiente = ejemplos[indice];
          await espera(260);
          for (let i = 1; i <= siguiente.length; i += 1) {
            destino.textContent = siguiente.slice(0, i);
            await espera(55);
          }
        }
      };
      ciclo();
    }
  }

  // ---------- 2. Formulario de pre-registro ----------
  const formulario = $('[data-preregistro]');
  const campoBusco = $('#f-busco');
  const irAlFormulario = (enfocar) => {
    const seccion = $('#sumate');
    if (!seccion) return;
    seccion.scrollIntoView({ behavior: reducirMovimiento ? 'auto' : 'smooth', block: 'start' });
    if (enfocar) setTimeout(() => enfocar.focus({ preventScroll: true }), reducirMovimiento ? 0 : 450);
  };

  // La búsqueda de la portada se anota en "Lo que estás buscando"
  const busqueda = $('[data-busqueda]');
  if (busqueda && campoBusco) {
    busqueda.addEventListener('submit', (e) => {
      e.preventDefault();
      const texto = $('#busqueda-campo', busqueda).value.trim();
      if (texto) campoBusco.value = (campoBusco.value ? `${campoBusco.value}, ${texto}` : texto).slice(0, 200);
      irAlFormulario($('#f-nombre'));
    });
  }
  // Si alguien llegó con ?busco=... (por ejemplo, sin JavaScript desde la portada)
  const desdeUrl = new URLSearchParams(location.search).get('busco');
  if (desdeUrl && campoBusco && !campoBusco.value) campoBusco.value = desdeUrl.slice(0, 200);

  // "Avisame cuando salga" de STJ-Manager tilda su casilla y lleva al formulario
  const avisameStj = $('[data-avisame-stj]');
  const casillaStj = $('#f-interes_stj');
  if (avisameStj && casillaStj) {
    avisameStj.addEventListener('click', (e) => {
      e.preventDefault();
      casillaStj.checked = true;
      casillaStj.focus();
    });
  }

  if (!formulario) return;

  const conectado = formulario.hasAttribute('data-conectado');
  const endpoint = formulario.getAttribute('action');

  // Contar una visita por pestaña (solo fecha y número; sin cookies ni datos de la persona)
  if (conectado) {
    try {
      if (!sessionStorage.getItem('chetenes-visita')) {
        sessionStorage.setItem('chetenes-visita', '1');
        fetch(`${endpoint}?visita=1`, { method: 'GET', mode: 'no-cors', credentials: 'omit' }).catch(() => {});
      }
    } catch { /* sin sessionStorage no se cuenta */ }
  }

  // Origen: ?ref=colegas guarda "colegas" (identifica al grupo que compartió el enlace, no a la persona)
  const ref = (new URLSearchParams(location.search).get('ref') || '').toLowerCase();
  const campoOrigen = $('[data-origen]', formulario);
  if (campoOrigen && /^[a-z0-9-]{1,40}$/.test(ref)) campoOrigen.value = ref;

  const inicio = Date.now();
  const campoSegundos = $('[data-segundos]', formulario);
  const actualizarSegundos = () => { if (campoSegundos) campoSegundos.value = String(Math.round((Date.now() - inicio) / 1000)); };
  formulario.addEventListener('input', actualizarSegundos);

  const estado = $('[data-estado]', formulario);
  const boton = $('button[type="submit"]', formulario);
  const emailValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const pareceTelefono = (v) => /^[\d\s()+-]+$/.test(v);
  const soloDigitos = (v) => v.replace(/\D/g, '');

  const limpiarErrores = () => {
    formulario.querySelectorAll('.campo__error').forEach((p) => { p.hidden = true; p.textContent = ''; });
    formulario.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    estado.textContent = '';
    estado.classList.remove('es-error');
  };

  const marcar = (errores) => {
    let primero = null;
    for (const clave of ['nombre', 'ciudad', 'que_repara', 'contacto', 'acepto']) {
      if (!errores[clave]) continue;
      const p = $(`#e-${clave}`, formulario);
      if (p) { p.textContent = errores[clave]; p.hidden = false; }
      const campo = $(`#f-${clave}`, formulario);
      if (campo) {
        campo.setAttribute('aria-invalid', 'true');
        if (!primero) primero = campo;
      }
    }
    if (primero) primero.focus();
  };

  const validar = (d) => {
    const e = {};
    if (d.nombre.length < 2) e.nombre = 'Falta tu nombre o el de tu taller.';
    if (d.ciudad.length < 2) e.ciudad = 'Falta tu ciudad.';
    if (d.que_repara.length < 2) e.que_repara = 'Contanos qué reparás.';
    if (d.contacto) {
      const esTelefono = pareceTelefono(d.contacto);
      if (esTelefono && (soloDigitos(d.contacto).length < 8 || soloDigitos(d.contacto).length > 15)) {
        e.contacto = 'El WhatsApp tiene que tener entre 8 y 15 números, con código de área.';
      } else if (!esTelefono && !emailValido(d.contacto)) {
        e.contacto = 'Ese email no parece completo: revisá que tenga @ y dominio.';
      }
    }
    if (!d.consentimiento) e.acepto = 'Para anotarte tenés que aceptar la política de privacidad.';
    return e;
  };

  const leer = () => {
    actualizarSegundos();
    const fd = new FormData(formulario);
    const texto = (k) => String(fd.get(k) || '').trim();
    return {
      nombre: texto('nombre'),
      ciudad: texto('ciudad'),
      que_repara: texto('que_repara'),
      contacto: texto('contacto'),
      busco: texto('busco'),
      interes_stj: fd.get('interes_stj') === 'si',
      consentimiento: fd.get('acepto') === 'si',
      sitio_web: texto('sitio_web'),
      segundos: Number(texto('segundos')) || 0,
      origen: texto('origen'),
      version_privacidad: texto('version_privacidad'),
    };
  };

  const mostrarExito = () => {
    const exito = document.createElement('div');
    exito.className = 'registro__exito';
    exito.tabIndex = -1;
    const titulo = document.createElement('h3');
    titulo.textContent = estado.dataset.exito || 'Listo, quedaste anotado.';
    const texto = document.createElement('p');
    texto.textContent = estado.dataset.exitoDetalle || '';
    const compartir = document.createElement('a');
    compartir.className = 'boton';
    compartir.textContent = 'Compartir por WhatsApp';
    const direccion = location.href.split(/[?#]/)[0];
    compartir.href = `https://wa.me/?text=${encodeURIComponent(`Che, tenés...? Placas y chips entre técnicos, con foro de ayuda. Anotate en ${direccion}`)}`;
    exito.append(titulo, texto, compartir);
    formulario.replaceWith(exito);
    exito.focus();
  };

  const error = (mensaje) => {
    estado.classList.add('es-error');
    estado.textContent = mensaje;
  };

  formulario.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    limpiarErrores();
    const datos = leer();
    const errores = validar(datos);
    if (Object.keys(errores).length) { marcar(errores); return; }
    if (!conectado) { error(estado.dataset.sinConexion || 'La lista de espera todavía no está conectada.'); return; }

    boton.disabled = true;
    const textoBoton = boton.textContent;
    boton.textContent = 'Enviando…';
    try {
      // text/plain evita el pedido previo (preflight) que Apps Script no contesta
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(datos),
        credentials: 'omit',
      });
      const respuesta = await r.json().catch(() => ({}));
      if (r.ok && respuesta.ok) { mostrarExito(); return; }
      if (respuesta.errores) { marcar(respuesta.errores); return; }
      error(respuesta.mensaje || estado.dataset.error || 'No se pudo enviar. Probá de nuevo en un rato.');
    } catch {
      error(estado.dataset.error || 'No se pudo enviar. Revisá tu conexión y probá de nuevo.');
    } finally {
      if (boton.isConnected) { boton.disabled = false; boton.textContent = textoBoton; }
    }
  });
})();
