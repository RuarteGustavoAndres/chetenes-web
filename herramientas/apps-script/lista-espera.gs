/**
 * Che, tenés? — receptor de la lista de espera (Google Apps Script).
 *
 * Qué es: un programita que corre gratis en los servidores de Google, pegado a
 * una planilla de Google Sheets de tu cuenta. La landing le manda cada anotado
 * y este código lo escribe como un renglón nuevo en la planilla.
 *
 * Por qué no hay claves: la dirección del programa (la "URL de la aplicación
 * web") es pública a propósito, como la dirección de un buzón. No da acceso a
 * la planilla: solo sabe recibir anotados con las reglas de abajo. La planilla
 * sigue siendo privada y solo la ves vos.
 *
 * Cómo instalarlo: ver docs/LISTA-DE-ESPERA.md, paso a paso.
 */

// ---- Ajustes ---------------------------------------------------------------

var HOJA_ANOTADOS = 'Anotados';
var HOJA_VISITAS = 'Visitas';
var TOPE_POR_DIA = 300;          // freno contra robots: anotados por día como máximo
var SEGUNDOS_MINIMOS = 3;        // menos que esto para completar el formulario = robot
var MESES_CONSERVACION = 12;     // la política de privacidad promete borrar a los 12 meses
var ZONA = 'America/Argentina/Buenos_Aires';

var LARGOS = { nombre: 80, ciudad: 80, que_repara: 300, contacto: 120, busco: 200, origen: 40 };

// Dirección de la landing, para el botón "Volver" cuando alguien se anota sin JavaScript.
var DIRECCION_LANDING = 'https://ruartegustavoandres.github.io/chetenes-web/';

var COLUMNAS = [
  'fecha_utc', 'fecha_argentina', 'nombre', 'ciudad', 'que_repara',
  'contacto', 'busco', 'interes_stj', 'origen', 'version_privacidad'
];

// ---- Recibir un anotado (POST) ---------------------------------------------

function doPost(e) {
  // La landing manda JSON (con JavaScript) o un formulario común (sin JavaScript).
  var esFormulario = !!(e && e.postData && /x-www-form-urlencoded/.test(e.postData.type || ''));
  var responder = esFormulario ? responderPagina : responderJson;
  var datos;
  if (esFormulario) {
    var p = e.parameter || {};
    datos = {
      nombre: p.nombre, ciudad: p.ciudad, que_repara: p.que_repara, contacto: p.contacto,
      busco: p.busco, interes_stj: p.interes_stj === 'si', consentimiento: p.acepto === 'si',
      sitio_web: p.sitio_web, segundos: p.segundos, origen: p.origen,
      version_privacidad: p.version_privacidad
    };
  } else {
    try {
      datos = JSON.parse((e && e.postData && e.postData.contents) || '');
    } catch (err) {
      return responder({ ok: false, mensaje: 'El pedido llegó mal armado.' });
    }
  }
  if (!datos || typeof datos !== 'object') {
    return responder({ ok: false, mensaje: 'El pedido llegó mal armado.' });
  }

  // Trampa para robots 1: campo oculto que una persona nunca completa.
  // Si viene lleno, respondemos "ok" para no darle pistas al robot, y no guardamos nada.
  if (texto(datos.sitio_web, 200) !== '') return responder({ ok: true });

  // Trampa para robots 2: tiempo mínimo. Si la cuenta da negativa (reloj del
  // celular adelantado), se acepta: así no perdemos anotados reales.
  // Sin JavaScript el campo llega vacío y no se controla.
  var segundos = Number(datos.segundos);
  if (String(datos.segundos || '') !== '' && isFinite(segundos) && segundos >= 0 && segundos < SEGUNDOS_MINIMOS) {
    return responder({ ok: true });
  }

  var fila = {
    nombre: texto(datos.nombre, LARGOS.nombre),
    ciudad: texto(datos.ciudad, LARGOS.ciudad),
    que_repara: texto(datos.que_repara, LARGOS.que_repara),
    contacto: texto(datos.contacto, LARGOS.contacto),
    busco: texto(datos.busco, LARGOS.busco),
    interes_stj: datos.interes_stj === true ? 'si' : '',
    origen: origenValido(datos.origen),
    version_privacidad: texto(datos.version_privacidad, 20)
  };

  var errores = {};
  if (fila.nombre.length < 2) errores.nombre = 'Falta tu nombre o el de tu taller.';
  if (fila.ciudad.length < 2) errores.ciudad = 'Falta tu ciudad.';
  if (fila.que_repara.length < 2) errores.que_repara = 'Contanos qué reparás.';
  if (datos.consentimiento !== true) errores.acepto = 'Para anotarte tenés que aceptar la política de privacidad.';
  if (Object.keys(errores).length) return responder({ ok: false, errores: errores });

  var candado = LockService.getScriptLock();
  if (!candado.tryLock(10000)) return responder({ ok: false, mensaje: 'Hay mucha gente anotándose. Probá de nuevo en un minuto.' });
  try {
    if (!sumarAlContadorDelDia('anotados', TOPE_POR_DIA)) {
      return responder({ ok: false, mensaje: 'Por hoy llegamos al máximo de anotados. Probá mañana.' });
    }
    var ahora = new Date();
    hoja(HOJA_ANOTADOS, COLUMNAS).appendRow([
      ahora.toISOString(),
      Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd HH:mm'),
      sinFormula(fila.nombre),
      sinFormula(fila.ciudad),
      sinFormula(fila.que_repara),
      sinFormula(fila.contacto),
      sinFormula(fila.busco),
      fila.interes_stj,
      fila.origen,
      sinFormula(fila.version_privacidad)
    ]);
  } finally {
    candado.releaseLock();
  }
  return responder({ ok: true });
}

// ---- Contar una visita a la portada (GET ?visita=1) -------------------------
// Guarda solo la fecha y un número. Nada del visitante.

function doGet(e) {
  if (e && e.parameter && e.parameter.visita === '1') {
    var candado = LockService.getScriptLock();
    if (candado.tryLock(5000)) {
      try {
        var dia = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');
        var h = hoja(HOJA_VISITAS, ['fecha', 'visitas']);
        var valores = h.getDataRange().getValues();
        var encontrada = false;
        for (var i = valores.length - 1; i >= 1; i--) {
          if (String(valores[i][0]) === dia) {
            h.getRange(i + 1, 2).setValue(Number(valores[i][1]) + 1);
            encontrada = true;
            break;
          }
        }
        if (!encontrada) h.appendRow([dia, 1]);
      } finally {
        candado.releaseLock();
      }
    }
  }
  return responderJson({ ok: true });
}

// ---- Mantenimiento ---------------------------------------------------------

/**
 * Borra a los anotados de más de MESES_CONSERVACION meses.
 * Programalo para que corra solo una vez por día (ver la guía, paso 7).
 */
function borrarViejos() {
  var h = hoja(HOJA_ANOTADOS, COLUMNAS);
  var limite = new Date();
  limite.setMonth(limite.getMonth() - MESES_CONSERVACION);
  var valores = h.getDataRange().getValues();
  for (var i = valores.length - 1; i >= 1; i--) {
    var fecha = new Date(valores[i][0]);
    if (!isNaN(fecha) && fecha < limite) h.deleteRow(i + 1);
  }
}

/**
 * Borra a quien pida la baja. Escribí su contacto (email o WhatsApp) entre las
 * comillas de BUSCAR y apretá "Ejecutar". Primero mirá el registro de ejecución:
 * dice cuántos renglones borró.
 */
function borrarPorContacto() {
  var BUSCAR = '';  // por ejemplo: 'persona@ejemplo.com' o '2364123456'
  if (!BUSCAR) throw new Error('Completá BUSCAR antes de ejecutar.');
  var h = hoja(HOJA_ANOTADOS, COLUMNAS);
  var col = COLUMNAS.indexOf('contacto');
  var valores = h.getDataRange().getValues();
  var borrados = 0;
  for (var i = valores.length - 1; i >= 1; i--) {
    if (String(valores[i][col]).indexOf(BUSCAR) !== -1) {
      h.deleteRow(i + 1);
      borrados++;
    }
  }
  Logger.log('Renglones borrados: ' + borrados);
}

// ---- Ayudantes -------------------------------------------------------------

function responderJson(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Página simple para quien se anotó sin JavaScript.
function responderPagina(obj) {
  var titulo = obj.ok ? 'Listo, quedaste anotado.' : 'No pudimos anotarte';
  var detalle = obj.ok
    ? 'Si conocés a un colega con scrap guardado, pasale el link.'
    : (obj.mensaje || Object.keys(obj.errores || {}).map(function (k) { return obj.errores[k]; }).join(' '));
  var html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>chetenes</title><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;line-height:1.5">' +
    '<h1>' + escaparHtml(titulo) + '</h1><p>' + escaparHtml(detalle) + '</p>' +
    '<p><a href="' + escaparHtml(DIRECCION_LANDING) + '" target="_top">Volver a chetenes</a></p></body>';
  return HtmlService.createHtmlOutput(html).setTitle('chetenes');
}

function escaparHtml(t) {
  return String(t).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function texto(valor, largo) {
  if (typeof valor !== 'string') return '';
  return valor.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, largo);
}

// Evita que alguien meta una fórmula en tu planilla (empieza con = + - @).
function sinFormula(v) {
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

// ?ref=colegas en el enlace de invitación: solo minúsculas, números y guiones.
function origenValido(v) {
  var t = texto(v, LARGOS.origen);
  return /^[a-z0-9-]{1,40}$/.test(t) ? t : '';
}

function hoja(nombre, encabezados) {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var h = libro.getSheetByName(nombre);
  if (!h) {
    h = libro.insertSheet(nombre);
    h.appendRow(encabezados);
    h.setFrozenRows(1);
  }
  return h;
}

function sumarAlContadorDelDia(clave, tope) {
  var props = PropertiesService.getScriptProperties();
  var dia = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');
  var k = clave + '_' + dia;
  var n = Number(props.getProperty(k) || '0');
  if (n >= tope) return false;
  props.setProperty(k, String(n + 1));
  return true;
}
