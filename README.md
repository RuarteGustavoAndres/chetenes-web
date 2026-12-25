# Che, tenés?: página de presentación y lista de espera

Página de presentación de **Che, tenés?**, la red para que técnicos de todo el país publiquen y consigan scrap (placas donantes, chips rescatados y equipos para repuesto), con un foro de ayuda. Tiene una lista de espera corta (nombre, ciudad y qué reparás) para medir el interés durante 21 días.

- Es una **página estática**: archivos HTML, CSS y JavaScript que GitHub Pages sirve gratis. No hay servidor propio.
- Las respuestas de la lista de espera se guardan en una **planilla privada de Google** a través de Google Apps Script. No hay claves en el código.
- Sin librerías de terceros: solo hace falta Node.js 20 o más nuevo para armarla.
- Todo lo que se ve sale de `config.json`.

## Qué hay en la carpeta

```
config.json                 textos, enlaces, contacto y orden de las secciones (lo que vas a editar)
build.mjs                   arma la página en dist/ a partir de config.json y site/
pruebas.mjs                 revisa que la página esté bien armada (58 controles)
CNAME                       el dominio previsto, sin confirmar; GitHub lo ignora (ver docs/DOMINIO.md)
.github/workflows/pages.yml prueba cada cambio y publica main, solo si GitHub Pages está prendido
site/
  plantilla.html            encabezado, pie y datos para buscadores y WhatsApp
  secciones/                una sección de la página por archivo
  paginas/                  privacidad, términos, reglas, aviso legal, retiro, gracias y 404
  estilos.css               colores, tipografías y diseño
  app.js                    animación de la portada y envío del formulario
  publico/                  tipografías, ícono e imagen para compartir
herramientas/
  apps-script/              el código que recibe la lista de espera en Google
  imagen-compartir.html     de acá sale site/publico/og.jpg, la imagen que se ve al compartir
docs/
  LISTA-DE-ESPERA.md        cómo conectar la lista de espera, paso a paso
  DOMINIO.md                cómo apuntar el dominio cuando lo compres, paso a paso
```

## Antes de publicar (lo que falta y es tuyo)

Todo esto se completa en `config.json`. Mientras un dato diga `COMPLETAR` o esté vacío, la página no lo muestra; las páginas legales marcan `[pendiente]` en su lugar.

**Este repo es público:** lo que escribas acá lo puede leer cualquiera, aunque la página no lo muestre.

1. **Tus datos como responsable** (`responsable`): nombre o razón social, CUIT y domicilio. Sin ellos la página **no te deja conectar la lista de espera**, porque la Ley 25.326 pide decir quién guarda los datos.
2. **La lista de espera** (`lista_espera.endpoint`): la dirección de tu Apps Script. Ver `docs/LISTA-DE-ESPERA.md`.
3. **Quién está detrás** (`quien`): tus párrafos y tu foto (por ejemplo `site/publico/tavo.jpg`). Sin los dos, la sección no aparece.
4. **Foto de una placa real** (`ejemplo.foto`): opcional. Cambiá también los datos del ejemplo por una placa de tu taller.
5. **Cafecito** (`aportes.cafecito_url`): con el enlace aparece la sección de aportes. Sin enlace no aparece.
6. **STJ-Manager** (`stj_manager.url`): sin dirección dice "Próximamente".
7. **El correo** (`contacto.email`): una casilla que ya exista y leas vos. Sin correo no se publica ninguna dirección, no aparece la sección "Moderadores" y no se puede conectar la lista de espera.
8. **Revisión legal**: privacidad, términos, aviso legal y retiro dicen BORRADOR. Cuando un abogado los revise, poné `paginas.aviso_borrador` en `false`.

## Probar en tu máquina

```bash
node pruebas.mjs        # tiene que terminar en "58 de 58 pruebas pasaron"
node build.mjs          # arma dist/
npx serve dist          # o cualquier servidor estático; abrí la dirección que muestra
```

## Publicar en GitHub Pages

Aceptar un cambio en `main` **no publica nada** mientras GitHub Pages esté apagado: solo se corren las pruebas.

1. Cuando quieras publicarla: en el repo, **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Pestaña **Actions → Página → Run workflow**. Corre las pruebas, arma la página y la publica. De ahí en más se publica sola con cada cambio que entre a `main`.
3. Sin dominio propio queda en `https://ruartegustavoandres.github.io/chetenes-web/`. Las direcciones internas se ajustan solas.
4. Con dominio propio: seguí `docs/DOMINIO.md`.

GitHub Pages es gratis y alcanza de sobra para esta etapa, pero sus condiciones no permiten usarlo para un comercio en línea. Cuando chetenes tenga publicaciones y ventas, hay que mudarlo a otro alojamiento.

## Cambiar textos y secciones

- **Textos y enlaces:** editá `config.json`.
- **Sacar una sección:** borrá su nombre de la lista `secciones`. **Cambiar el orden:** mové los nombres.
- **Agregar una sección:** creá `site/secciones/mi-seccion.html` y sumá `"mi-seccion"` a la lista. Adentro podés usar `{{ruta.al.valor}}`, `{{#cada lista}}…{{/cada}}` y `{{#si valor}}…{{sino}}…{{/si}}`.
- **Colegas:** solo aparecen los que tienen `url` y `"permiso": true`.

Si algo está mal escrito, `node build.mjs` se frena y te dice en qué archivo y qué falta.

## Lo que la página promete y lo que no

La página dice que chetenes **no cobra, no recibe ni guarda plata y no interviene en las ventas**. No promete pagos protegidos ni resguardo de dinero. Tampoco promete BIOS para el arranque: la sección de archivos queda para después.
