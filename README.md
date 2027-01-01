# Mi cuadrante (BIR Cieza)

App web instalable en el iPhone (PWA) para llevar el cuadrante de trabajo: días de
trabajo, libres, asuntos propios y vacaciones; festivos; servicios fuera de la base;
saldo de asuntos propios y código para el widget.

Funciona sin cobertura con lo último cargado. Lo que cambies sin conexión se guarda en
el teléfono, se ve como pendiente y se envía a Supabase al volver la conexión.

## Contenido

| Ruta | Para qué |
|---|---|
| `src/calc.ts` | Fechas (hora de España), asuntos propios, patrón, código del widget, validación de importación |
| `src/reglas.ts` | Reglas editables: asuntos propios al año, cada cuántos meses, inicio |
| `src/modelo.ts` | Datos en el teléfono y cola de cambios pendientes |
| `src/nube.ts` | Entrada con código por correo y sincronización con Supabase |
| `src/pantallas/` | Inicio, Cuadrante, Festivos, Permisos, Más |
| `supabase/migrations/0001_cuadrante.sql` | Tablas, RLS y lista de correos permitidos |
| `supabase/tests/rls_test.sql`, `scripts/probar-rls.sh` | Prueba de que un usuario no ve datos de otro |
| `public/sw.js` | Caché para abrir sin cobertura |
| `datos-2027.json` | Tu cuadrante de 2027 (no se sube a git) |

## 1. Probar en tu ordenador

```bash
npm install
npm test           # lógica: asuntos propios, racha, patrón, bisiestos, código del widget, importación
npm run dev        # http://localhost:5173
```

Sin `.env`, la app funciona en **modo sin cuenta**: los datos solo quedan en ese navegador.

## 2. Crear la base de datos en Supabase (plan gratuito)

1. En supabase.com crea un proyecto (plan Free). Elige región UE.
2. **SQL Editor** → pega el contenido de `supabase/migrations/0001_cuadrante.sql` → Run.
3. **Permitir tu correo.** Solo los correos de `correos_permitidos` pueden entrar. En el SQL Editor:
   ```sql
   insert into public.correos_permitidos (email) values ('TU-CORREO@ejemplo.com');
   ```
   Para añadir un compañero, insertar su correo igual. Cada uno verá solo sus datos.
4. **Authentication → Email Templates → Magic Link**: incluye el código en el correo para que
   funcione desde la app instalada (el enlace abriría Safari, no la app):
   ```
   Tu código: {{ .Token }}
   ```
5. **Authentication → URL Configuration → Site URL**: pon la URL de tu web (la del paso 4).
6. **Project Settings → API**: copia *Project URL* y la clave **anon / publishable**.
   **Nunca** la clave `service_role`.
7. Crea `.env` a partir de `.env.example` y pon esos dos valores. `.env` no se sube a git.

Para comprobar el aislamiento entre usuarios en una base de prueba local:
```bash
PGHOST=localhost PGUSER=postgres PGPASSWORD=... PGDATABASE=rls_cuadrante ./scripts/probar-rls.sh
```
Debe terminar con `RLS OK`.

## 3. Importar tu cuadrante

Abre la app → **Más** → **Importar datos-2027.json** y elige el archivo. Sustituye los días,
festivos y servicios de ese año. Los días sin marcar (0) se quedan sin marcar.

Formato esperado:
```json
{
  "ano": 2027,
  "dias": "…365 cifras de 0 a 4…",
  "festivos": [{ "fecha": "2027-01-01", "nombre": "Año Nuevo", "ambito": "Nacional" }],
  "servicios": [{ "fecha": "2027-03-29", "nombre": "Cobertura en Jumilla" }],
  "ajustes": { "ap_inicio": null, "vacaciones": {} }
}
```
Cifras de `dias`: `0` sin marcar · `1` trabajo · `2` libre · `3` asunto propio · `4` vacaciones.

## 4. Publicarla en un hosting gratuito

Netlify (plan gratuito), el camino más corto:

1. Sube esta carpeta a un repositorio de GitHub (sin `.env` ni `datos-2027.json`; ya están en `.gitignore`).
2. En netlify.com → **Add new site → Import an existing project** → elige el repositorio.
   El archivo `netlify.toml` ya pone el comando de build (`npm run build`) y la carpeta `dist`.
3. **Site configuration → Environment variables**: añade `VITE_SUPABASE_URL` y
   `VITE_SUPABASE_ANON_KEY` con los valores del paso 2.6. Luego **Deploys → Trigger deploy**.
4. Copia la URL `https://…netlify.app` y ponla como *Site URL* en Supabase (paso 2.5).

Cloudflare Pages funciona igual: build `npm run build`, salida `dist`, mismas dos variables.
La app usa rutas con `#` (`#/cuadrante`), así que no necesita configuración extra de redirecciones.

## 5. Instalarla en el iPhone

1. Abre la URL en **Safari** (en Chrome o en otras apps no sale la opción).
2. Toca **Compartir** (cuadrado con flecha) → **Añadir a la pantalla de inicio**.
3. Abre el icono **Cuadrante** desde la pantalla de inicio: se ve a pantalla completa, sin barra de Safari.
4. Entra con tu correo: te llega un código de 6 cifras por correo; escríbelo en la app.

## Reglas que puedes cambiar

- **Asuntos propios**: `src/reglas.ts`. Por defecto: 4 al año, uno cada 3 meses
  (1 hasta el 31 de marzo, 2 hasta el 30 de junio, 3 hasta el 30 de septiembre, 4 hasta el 31 de diciembre).
  Lo no gastado se acumula. En **Permisos** puedes cambiar la fecha desde la que se cuentan los trimestres.
  Si pides uno antes de que te toque, la app lo avisa pero te deja hacerlo.
- **Código del widget**: **Más → Pasarlo al widget → Copiar código**. Son 93 caracteres:
  1 para el año y 92 que codifican 368 días (4 por carácter). Hay que volver a copiarlo cada vez que cambie el cuadrante.

## Sin cobertura

- La app y sus datos quedan en el teléfono. Se abre sin conexión con lo último cargado.
- Cada cambio se guarda en la cola del teléfono. En **Más** se ve cuántos cambios están pendientes.
- Al volver la conexión (o al abrir la app) se envían en orden y se baja lo de la nube.

## Desarrollo

- `npm run build` compila (TypeScript estricto + Vite).
- Las pantallas se verificaron a 390 px de ancho (iPhone): sin nada cortado ni tapado por la barra inferior.
