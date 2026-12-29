# Panel de métricas

Dos maneras de verlo:

- **En tu Mac:** `npm run stats` abre el panel en el navegador. Usa tu sesión de `wrangler`, sin nada público.
- **Desde cualquier lugar:** `https://yugi.durazno.org/admin`, protegido por Cloudflare Access con segundo factor. Mientras no
  se configure responde 404 a todo el mundo.

## Abrir `/admin` (una sola vez)

En <https://dash.cloudflare.com>, dentro de **Zero Trust**:

1. **Access controls → Access settings → Allow multi-factor authentication:** marca *Authenticator application* y *Biometrics*.
2. **Access controls → Applications → Create → Self-hosted:** dominio `yugi.durazno.org`, ruta `admin`.
3. **Policy:** acción *Allow*, regla *Emails* con tu correo, y exige MFA.
4. Copia el **Application Audience (AUD) Tag** y el dominio de tu equipo (`algo.cloudflareaccess.com`) a `ACCESS_AUD` y
   `ACCESS_TEAM_DOMAIN` en `wrangler.jsonc`, y publica. No son secretos: solo dicen a quién creerle.
