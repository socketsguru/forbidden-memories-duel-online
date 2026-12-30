# Panel de métricas

Dos maneras de verlo:

- **En tu Mac:** `npm run stats` abre el panel en el navegador. Usa tu sesión de `wrangler`, sin nada público.
- **Desde cualquier lugar:** <https://yugi.durazno.org/admin>, protegido por Cloudflare Access.

## Quién puede entrar

Lo decide la aplicación `yugi` en <https://dash.cloudflare.com>, dentro de **Zero Trust → Access controls → Applications**:
su *policy* debe permitir solo tu correo y exigir MFA. Los métodos de MFA se activan en **Access settings**.

El Worker comprueba además que el pase lo firmó Access para esa aplicación. Si la borras y la creas de nuevo, cambia
su **Application Audience (AUD) Tag**: cópialo a `ACCESS_AUD` en `wrangler.jsonc` y publica. También se ve en la
dirección de la pantalla de entrada, después de `kid=`.
