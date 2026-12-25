# Lista de espera: dónde se guardan las respuestas

## El problema

**GitHub Pages no tiene servidor:** solo entrega archivos fijos (HTML, CSS, imágenes y JavaScript que corre en el navegador del visitante).
Entonces el formulario tiene que mandar los datos a otro lado, que sea gratis y que no necesite claves escritas en el código.

## Las opciones que miré

| Opción | Gratis | Claves en el código | Dónde quedan los datos | Contra |
| --- | --- | --- | --- | --- |
| **A. Google Apps Script + Google Sheets** (recomendada) | Sí | No | Una planilla privada en tu Google Drive | Tenés que instalar el script una vez (15 minutos, guía abajo). Los datos quedan en servidores de Google fuera de Argentina |
| B. Google Forms | Sí | No | Planilla de Google | El formulario sale con la cara de Google o hay que "engañarlo" con un truco que Google puede romper. Menos control contra robots |
| C. Formspree, Web3Forms y parecidos | Con tope de envíos por mes en el plan gratis (no verifiqué el número de hoy) | No | En la empresa del servicio | Hay que crear una cuenta nueva y depende de un tercero más |
| D. Cloudflare Workers + base D1 | Sí | No | Tu cuenta de Cloudflare | Más difícil de armar y mantener para esta etapa |
| E. Supabase o Firebase | Sí | Una clave pública en el código | Su servicio | Deja una clave escrita en el código, aunque sea pública |

**Recomendación: la A.** Ya tenés cuenta de Google, no suma otra empresa, la planilla la abrís desde el celular y se exporta a Excel.
"Apps Script" es un lenguaje de Google para automatizar sus programas; acá lo usamos como un buzón que recibe cada anotado y lo escribe en la planilla.

### ¿La dirección del script no es una clave?

No. Es como la dirección de un buzón: cualquiera que mire la página la ve, igual que vería la dirección de un formulario.
**No da acceso a la planilla.** El script solo sabe agregar renglones, con estas reglas:

- **Campo trampa:** un casillero oculto que las personas no ven. Si viene completo, es un robot y no se guarda.
- **Tiempo mínimo:** menos de 3 segundos para completar el formulario es un robot.
- **Tope diario:** 300 anotados por día como máximo, para que un ataque no te llene la planilla.
- **Textos recortados y limpios:** cada campo tiene un largo máximo y se neutraliza lo que empiece con `=`, `+`, `-` o `@`, para que nadie meta una fórmula en tu planilla.
- **Consentimiento obligatorio:** sin la casilla tildada, no se guarda.
- **No guarda la IP** de quien se anota.

## Qué se guarda

Una hoja **Anotados** con estas columnas: fecha en hora universal, fecha en hora argentina, nombre, ciudad, qué repara, contacto (opcional), qué pieza busca (opcional), si quiere que le avisen de STJ-Manager, origen (`?ref=` del enlace de invitación) y versión de la política de privacidad que aceptó.

Una hoja **Visitas** con la fecha y cuántas veces se abrió la portada ese día. **Nada del visitante.**
Con las dos hojas medís en 21 días cuántos entran y cuántos se anotan.

## Instalación, paso a paso (lo hacés vos, una sola vez)

1. **Planilla:** en Google Drive, creá una hoja de cálculo nueva llamada `chetenes - lista de espera`. No la compartas con nadie.
2. **Script:** en la planilla, abrí el menú **Extensiones → Apps Script**. Se abre un editor con un archivo `Código.gs`.
3. **Pegar el código:** borrá lo que hay y pegá el contenido de `herramientas/apps-script/lista-espera.gs` de este repo. Guardá con el ícono del disquete.
4. **Publicarlo como aplicación web:** botón **Implementar → Nueva implementación**. En el engranaje elegí **Aplicación web**.
   - Descripción: `lista de espera v1`.
   - Ejecutar como: **Yo** (tu cuenta).
   - Quién tiene acceso: **Cualquier usuario** (así los visitantes pueden mandar el formulario sin tener cuenta de Google).
5. **Autorizar:** Google te va a pedir permiso para que el script escriba en tu planilla. Como el script es tuyo y no pasó por la revisión de Google, aparece el cartel "Google no verificó esta app": tocá **Configuración avanzada → Ir a … (no seguro)** y aceptá. Ese permiso es solo para tu propia planilla.
6. **Copiar la dirección:** al terminar te muestra la **URL de la aplicación web**, que termina en `/exec`. Pegala en `config.json`, en `lista_espera.endpoint`. Ojo: la página no te deja conectarla hasta que completes tus datos en `responsable` (nombre, CUIT y domicilio) y un correo en `contacto.email`, porque la Ley 25.326 pide decir quién guarda los datos y cómo pedir que se borren. Si cambiás de dominio, cambiá también `DIRECCION_LANDING` al principio del código: es el botón "Volver" que ve quien se anota sin JavaScript.
7. **Borrado automático a los 12 meses:** en el editor de Apps Script, menú de la izquierda **Activadores (el reloj) → Agregar activador**. Función `borrarViejos`, fuente "Según tiempo", "Temporizador por días", a la hora que quieras. Esto cumple lo que promete la política de privacidad.
8. **Probar:** abrí la landing, anotate con datos de prueba y mirá que aparezca el renglón en la hoja `Anotados`. Después borrá ese renglón.

> Los nombres de los botones pueden cambiar un poco según la versión de Google. Si algo no coincide, avisame con una captura.

### Si cambiás el código del script

Cada cambio necesita **Implementar → Gestionar implementaciones → editar (lápiz) → Versión: nueva versión**. Así la dirección `/exec` sigue siendo la misma y no tenés que tocar la landing.

## Pedidos de baja

La Ley 25.326 te da **5 días hábiles** para borrar o corregir los datos de quien lo pida (confirmalo con el abogado que revise la página).

- **A mano:** abrí la planilla, buscá a la persona y borrá el renglón.
- **Con el script:** en el editor, abrí la función `borrarPorContacto`, escribí el email o WhatsApp entre las comillas de `BUSCAR`, elegí esa función arriba y apretá **Ejecutar**. El registro de ejecución dice cuántos borró. Después volvé a dejar `BUSCAR` vacío.

Google guarda versiones anteriores de la planilla en su historial. Si alguien pide la baja, borrá también esas versiones o consultá con el abogado si alcanza con borrar el renglón.

## Qué no pude probar

- No instalé el script en una cuenta de Google real: eso es tuyo. El código está revisado, pero la primera prueba de punta a punta la hacés vos en el paso 8.
- El envío desde la página usa un pedido "simple" para que Google lo acepte desde otro dominio. Si en tu prueba el formulario dice que falló pero el renglón aparece igual, avisame y lo ajusto.
