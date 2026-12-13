# Atlántico FS Pista

App web del CD Atlántico FS para jugadores y cuerpo técnico. Cada persona entra con su cuenta, los jugadores rellenan el wellness antes de cada sesión y todo se guarda en Supabase (proyecto `atlantico-fs-pista`).

## Publicarla en GitHub Pages

1. Crea un repositorio nuevo en GitHub, por ejemplo `atlantico-fs`.
2. Sube **todo el contenido de esta carpeta** a la raíz del repositorio, incluido el archivo oculto `.nojekyll`. En la web de GitHub: *Add file → Upload files*.
3. En el repositorio ve a *Settings → Pages* y en *Build and deployment* elige *Deploy from a branch*, rama `main`, carpeta `/ (root)`. Guarda.
4. En un par de minutos la app estará en `https://TU-USUARIO.github.io/atlantico-fs/`.

## Ajustes obligatorios en Supabase

En el panel de Supabase, proyecto `atlantico-fs-pista`:

1. **Authentication → URL Configuration**
   - *Site URL*: la dirección de GitHub Pages, p. ej. `https://TU-USUARIO.github.io/atlantico-fs/`
   - *Redirect URLs*: añade esa misma dirección.

   Sin esto, los emails de confirmación y de cambio de contraseña llevan a una dirección que no existe.
2. **Authentication → Sign In / Providers → Email**: comprueba que *Confirm email* está **activado**. Así nadie puede crear una cuenta con el email de otro jugador.
3. (Recomendado) **Authentication → Emails → SMTP Settings**: el correo que trae Supabase de serie solo envía unos pocos emails por hora. Si toda la plantilla se registra el mismo día, configura un SMTP propio (Gmail, Brevo, Resend…) o que se registren de forma escalonada.

## Cómo funcionan las cuentas

- Solo puede registrarse un email que esté en la tabla `jugador` o en `cuerpo_tecnico`. Para dar de alta a alguien nuevo, añade primero su fila (con su email) en esa tabla.
- Al registrarse recibe un email de confirmación. Después entra con email y contraseña.
- La columna `contrasena` de las tablas ya no se usa: las contraseñas las guarda Supabase Auth cifradas.

## Qué puede hacer cada uno

| | Jugador | Cuerpo técnico |
|---|---|---|
| Rellenar wellness | El suyo, antes de cada sesión planificada | — |
| Ver wellness | El suyo | Toda la plantilla, con alertas |
| Cargas, partidos, tests, lesiones | Solo los suyos | Toda la plantilla |
| Crear sesiones y marcarlas como realizadas | — | Sí |
| Teléfonos de la plantilla, tablas en bruto | — | Sí |

El wellness se guarda en la tabla `asiste` (columnas `horas_sueno`, `calidad_sueno`, `fatiga`, `dolor_muscular`, `estres`, `estado_animo`). Un jugador solo puede escribir esas columnas y solo en su propia fila; la carga (RPE, minutos, GPS…) no la puede tocar.

## Instalarla en el móvil

Abre la dirección en el móvil y usa *Compartir → Añadir a pantalla de inicio* (iPhone) o *Instalar app* (Android). Se abre a pantalla completa como una app.

## Archivos

- `index.html`: estructura y estilos
- `app.js`: lógica de la app
- `config.js`: dirección y clave pública de Supabase (es seguro que sea pública; los permisos los controla la base de datos)
- `manifest.webmanifest`, `sw.js`, iconos: para poder instalarla en el móvil
