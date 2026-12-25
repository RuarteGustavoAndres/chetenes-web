# Cómo apuntar chetenes.com a GitHub Pages

Guía para cuando tengas el dominio. `chetenes.com` es el nombre previsto, todavía sin confirmar: si elegís otro, reemplazalo en todos los pasos. La página funciona sin dominio propio, en la dirección gratis de GitHub Pages.

Fuente de todo lo técnico: la documentación oficial de GitHub, leída el 13/12/2026 ([dominio propio](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site), [verificar el dominio](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)).

## Palabras que vas a ver

- **DNS:** la "guía telefónica" de internet. Traduce `chetenes.com` a la dirección de la computadora que tiene la página.
- **Registro A:** dice "este dominio está en esta dirección IPv4" (cuatro números, como `185.199.108.153`).
- **Registro AAAA:** lo mismo, para direcciones IPv6 (las nuevas, más largas).
- **Registro CNAME:** dice "este nombre es un apodo de este otro nombre". Lo usamos para `www`.
- **Registro TXT:** un texto que se guarda en el DNS. GitHub lo usa para comprobar que el dominio es tuyo.
- **Dominio raíz o apex:** `chetenes.com`, sin nada adelante.
- **Archivo CNAME del repo:** un archivo de texto con el nombre del dominio. **No es lo mismo que el registro CNAME del DNS.** Está en este repo como anotación y no conecta nada: esta página se publica con GitHub Actions, y en ese caso GitHub [ignora ese archivo](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). El dominio se conecta en el paso 2.

## Paso 1: verificar el dominio en GitHub (antes de tocar el DNS)

Esto evita que otra persona en GitHub "se apropie" de tu dominio si algún día apagás la página. GitHub lo recomienda como primer paso.

1. En GitHub, tocá tu foto arriba a la derecha → **Settings** (la configuración de **tu perfil**, no la del repo).
2. En el menú de la izquierda, **Pages** → **Add a domain** → escribí `chetenes.com` → **Add domain**.
3. GitHub te muestra un registro **TXT**. Tiene esta forma:
   - Nombre: `_github-pages-challenge-RuarteGustavoAndres` (tu proveedor de dominio le agrega `.chetenes.com` solo)
   - Valor: un código que te da GitHub.
4. Cargalo en el panel DNS de donde compraste el dominio (paso 3 explica dónde).
5. Volvé a GitHub y tocá **Verify**. Puede tardar desde minutos hasta 24 horas. **No borres nunca ese TXT.**

## Paso 2: activar el dominio en el repo

1. En el repo `chetenes-web` → **Settings** → **Pages**.
2. En **Custom domain** escribí `chetenes.com` y **Save**.

Después corré la publicación una vez más, para que los enlaces internos usen el dominio nuevo: pestaña **Actions → Página → Run workflow**.

GitHub pide hacer esto **antes** de cargar los registros A: si el DNS apunta a GitHub sin que el repo tenga el dominio, otra persona podría publicar en él.

## Paso 3: cargar los registros en el DNS

Entrá al panel DNS de donde compraste el dominio (si es Cloudflare: el dominio → **DNS → Records**). Si hay registros que el proveedor puso solo (por ejemplo un A de "estacionamiento"), borralos.

| Tipo | Nombre | Valor |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `ruartegustavoandres.github.io` |
| TXT | `_github-pages-challenge-RuarteGustavoAndres` | el código del paso 1 |

- `@` significa "el dominio raíz".
- El CNAME de `www` apunta a tu usuario de GitHub **sin** el nombre del repo.
- **Si usás Cloudflare:** dejá cada registro con la nube **gris** ("DNS only"). Con la nube naranja, GitHub no puede emitir el certificado de seguridad.
- **No crees registros comodín** (`*`). GitHub advierte que dejan los subdominios expuestos a que otro los use, aunque el dominio esté verificado.

Con los dos (raíz y `www`), GitHub redirige solo de uno al otro.

## Paso 4: esperar y comprobar

Los cambios de DNS tardan entre minutos y 24 horas. Para comprobar desde la terminal de tu PC:

```bash
dig chetenes.com +noall +answer
dig www.chetenes.com +noall +answer
```

El primero tiene que mostrar las cuatro direcciones `185.199.x.153`, y el segundo, `ruartegustavoandres.github.io`.
En Windows sin `dig` podés usar `nslookup chetenes.com`.

## Paso 5: candado de seguridad (HTTPS)

1. Volvé a **Settings → Pages** del repo. Cuando el chequeo del dominio diga que está bien, se habilita **Enforce HTTPS**. Tildalo.
2. Puede tardar hasta 24 horas en habilitarse. GitHub emite el certificado gratis.

**HTTPS** es la versión cifrada de la página, la del candado. Sin él, el navegador marca el formulario como "no seguro".

## Si el dominio fuera chetenes.com.ar

Se compra en NIC Argentina con clave fiscal. NIC no tiene panel de registros: hay que "delegar" el dominio a un servicio de DNS (por ejemplo, Cloudflare en su plan gratis) y cargar ahí la misma tabla del paso 3. En **Custom domain** (paso 2) escribí `chetenes.com.ar`.

## Correo hola@chetenes.com

Cuando la casilla exista y la leas, cargala en `config.json` (`contacto.email`). El correo usa otros registros (MX y TXT), así que no choca con los de arriba. Si usás Cloudflare Email Routing, el panel los carga solo. Se puede hacer el mismo día.

## Si algún día apagás la página

Borrá los registros A, AAAA y CNAME del DNS **antes** de apagar GitHub Pages o borrar el repo. GitHub advierte que un dominio que sigue apuntando a una página apagada se puede robar.

## Límites de GitHub Pages que conviene saber

Según la [documentación de límites](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits):

- La página publicada puede pesar hasta 1 GB, y el tráfico sugerido es de 100 GB por mes. La landing pesa mucho menos.
- **GitHub Pages no se puede usar para hacer funcionar un negocio en línea o un comercio electrónico.** Para esta página de presentación, sin ventas ni cobros, está bien. La plataforma, con avisos y mensajes entre técnicos, va en un servidor aparte.
- GitHub guarda la dirección IP de cada visitante por seguridad ([qué es GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)). Por eso la política de privacidad lo menciona.
