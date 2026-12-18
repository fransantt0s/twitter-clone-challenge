# Flock: un clon de Twitter/X

[English](README.md) · **Español**

Flock es un clon full-stack de Twitter/X construido para un challenge técnico de 72 horas:
**Django + Django REST Framework + PostgreSQL** en el backend y **React + TypeScript + Vite** en el frontend.

**Repositorio:** https://github.com/fransantt0s/twitter-clone-challenge

### Funcionalidades obligatorias (todas implementadas)
- **Autenticación:** registro, login y logout con autenticación propia por cookie de sesión (sin servicios de terceros), rutas protegidas, y perfil con username único, bio y avatar.
- **Tweets:** publicar hasta 280 caracteres (un emoji cuenta como uno), borrar los propios, y un timeline de la gente que seguís con scroll infinito (paginación por cursor).
- **Social:** seguir/dejar de seguir, like/unlike con contador visible, listas de seguidores y seguidos en cada perfil.
- **Búsqueda:** usuarios por nombre o username.
- **Responsive, mobile-first:** barra inferior en celular (< 640px), barra de íconos en tablet (640–1024px) y barra lateral completa en desktop (> 1024px).

### Bonus del enunciado (3 de 5)
| Bonus | Qué construimos | Spec |
|---|---|---|
| **Notificaciones** | Eventos de follow, like y @mención; sin duplicados; se retiran al deshacer; sin autonotificaciones; contador de no leídas consultado cada 30 s; al abrir la página se marca como leído solo lo que viste | [07](docs/specs/07-notifications.md) |
| **Docker** | `docker compose up --build` levanta PostgreSQL, backend y frontend, y migra y carga datos solo; las imágenes subidas persisten en un volumen | [diseño §13](docs/superpowers/specs/2026-12-18-twitter-clone-design.md) |
| **Subida de imágenes** | Adjuntar una imagen a un tweet (o publicar solo una imagen). Se valida por su contenido, se achica a ≤ 1600 px sin recortar, se sirve con sus dimensiones (sin saltos de layout) y se abre en grande al tocarla | [10](docs/specs/10-tweet-images.md) |

### Extras más allá del enunciado
| Extra | Qué hace | Spec |
|---|---|---|
| **Fotos de perfil** | Subir, cambiar o quitar tu foto. Se guarda en versiones cuadradas de 96 px y 800 px (respetando la orientación EXIF), se muestra en todos lados, y las iniciales quedan como respaldo | [09](docs/specs/09-avatars.md) |
| **Vista ampliada** | Tocando una foto de perfil o la imagen de un tweet se abre en pantalla completa, de forma accesible | [09](docs/specs/09-avatars.md) |
| **Guardados (bookmarks)** | Guardar tweets en privado para leer después (sin contador ni notificación), ordenados por cuándo los guardaste | [11](docs/specs/11-bookmarks.md) |
| **Búsqueda de tweets** | Pestañas Personas / Tweets. Los tweets se buscan con **búsqueda de texto completo de PostgreSQL** (palabras enteras, `"frases"`, `OR`, `-excluir`) sobre un índice GIN | [13](docs/specs/13-tweet-search.md) |
| **Autocompletado de @menciones** | Escribí `@` en el compositor y aparece una lista de sugerencias usable con teclado y lectores de pantalla (combobox ARIA) | [14](docs/specs/14-mention-autocomplete.md) |
| **Resaltado de menciones en vivo** | Las `@menciones` se ponen azules mientras escribís, con la misma regla que después las convierte en links | [14](docs/specs/14-mention-autocomplete.md) |
| **Modo oscuro** | Sistema / Claro / Oscuro. Tokens de color semánticos, con un test que prohíbe colores fijos; sin destello blanco al cargar | [12](docs/specs/12-dark-mode.md) |
| **A quién seguir** | Sugerencias en la barra lateral y en el timeline vacío | [06](docs/specs/06-search.md) |

### Extras de ingeniería
- **CI en cada push** (GitHub Actions): ruff, pytest con mínimo de cobertura del 85%, eslint, tsc, Vitest con cobertura, y tests end-to-end con Playwright sobre Django + Vite + PostgreSQL reales.
- **Historial guiado por specs:** cada feature siguió spec → tests que fallan → implementación, cada paso en su propio commit, sin squash. Ver el [documento de diseño](docs/superpowers/specs/2026-12-18-twitter-clone-design.md) y su registro de cambios en la §17.
- **[Guía de testing](docs/testing.md):** mapea cada archivo de tests con lo que cubre y relaciona cada criterio de aceptación con su test.
- **Robustez:**
  - likes, follows y guardados idempotentes (resisten doble click y carreras);
  - paginación por cursor estable aunque lleguen filas nuevas;
  - un 400 en vez de un 500 ante registros simultáneos;
  - tests de cantidad de queries contra N+1;
  - un test del plan de consulta que mantiene la búsqueda sobre su índice.

**Tests:** 220 tests de backend (98,6% de cobertura; el CI falla por debajo de 85%), 148 tests de integración de frontend (97,2% de líneas) y 17 tests end-to-end con Playwright (desktop y celular).

---

## Runbook

### Prerrequisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Git | cualquiera reciente | clonar |
| **Docker** + Compose v2 | Docker **25+** (probado con 29.3) | el inicio rápido |
| Python | **3.12** | setup local / tests fuera de Docker |
| Node.js | **22 LTS** (también probado con 24) | setup local / tests de frontend |
| PostgreSQL | **16+** (Docker usa 16; probado localmente con 18) | solo setup local |

### Inicio rápido con Docker (recomendado)

```bash
git clone https://github.com/fransantt0s/twitter-clone-challenge.git
cd twitter-clone-challenge
docker compose up --build
```

Abrí **http://localhost:5173** y entrá con `demo@flock.dev` / `password123`.

No hace falta `.env`. En el primer arranque, el contenedor del backend corre solo las migraciones y el seed. El seed es idempotente, así que reiniciar no duplica datos.

> [!IMPORTANT]
> **Puertos.** El PostgreSQL de Docker se publica en el puerto **5433** de tu máquina, no en el 5432, para no chocar con un PostgreSQL que ya tengas instalado. Dentro de la red de Compose los servicios siguen usando `db:5432`.
> - Para conectarte desde tu máquina: `psql -h localhost -p 5433 -U flock flock` (contraseña `flock`).
> - Si cambiás el mapeo a `5432:5432`, primero frená tu PostgreSQL local o el contenedor no va a arrancar ("port is already allocated").
> - Los puertos **5173** (frontend) y **8000** (API) también tienen que estar libres.

Comandos útiles:

```bash
docker compose exec backend python manage.py seed --reset   # borra y vuelve a cargar los datos demo
docker compose exec backend python -m pytest                # tests de backend dentro de Docker
docker compose down -v                                       # baja todo y borra el volumen de la base
```

### Setup local (sin Docker)

**1. Base de datos.** Creá el rol y las dos bases (`flock` para la app, `flock_e2e` para los tests end-to-end) con un superusuario de PostgreSQL:

```bash
psql -U postgres -c "CREATE ROLE flock WITH LOGIN PASSWORD 'flock' CREATEDB;"
psql -U postgres -c "CREATE DATABASE flock OWNER flock;"
psql -U postgres -c "CREATE DATABASE flock_e2e OWNER flock;"
```

`CREATEDB` hace falta porque pytest crea una base temporal `test_flock`.

*¿No tenés PostgreSQL local?* Levantá solo la base de Docker con `docker compose up -d db` y, en `.env`, usá el puerto `5433` en `DATABASE_URL` y `E2E_DATABASE_URL`.

**2. Variables de entorno.** Desde la raíz del repo:

```bash
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
```

**3. Backend** (terminal 1):

macOS / Linux:
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed
python manage.py runserver        # http://localhost:8000
```

Windows (PowerShell):
```powershell
cd backend
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed
python manage.py runserver        # http://localhost:8000
```

**4. Frontend** (terminal 2):

```bash
cd frontend
npm ci
npm run dev                       # http://localhost:5173
```

Abrí **http://localhost:5173**. Vite hace de proxy de `/api` hacia Django, así que el navegador habla con un único origen.

### Datos de prueba (seed)

```bash
python manage.py seed            # crea los datos demo; si ya existen, no hace nada (exit 0)
python manage.py seed --reset    # borra todas las cuentas que no son superusuario y su contenido, y vuelve a cargar
```

El seed crea 12 usuarios con bios escritas a mano, 122 tweets repartidos en las últimas tres semanas (algunos con @menciones), 69 follows, likes cruzados y las notificaciones que resultan de todo eso. Todo pasa por la misma capa de servicios que usa la app, y el resultado es determinístico (semilla aleatoria fija).

### Correr los tests

| Suite | Comando (desde) | Notas |
|---|---|---|
| Backend: unitarios + integración + flujo de auth estilo E2E | `python -m pytest` (`backend/`, con el venv activo) | Muestra cobertura; **falla por debajo de 85%** |
| Frontend: integración (Vitest + Testing Library + MSW) | `npm test` (`frontend/`) | `npm run coverage` para el reporte de cobertura (mínimo 70%) |
| Frontend: lint y tipos | `npm run lint && npm run typecheck` (`frontend/`) | |
| End-to-end (Playwright) | una vez `npx playwright install chromium`, después `npm run e2e` (`frontend/`) | Necesita el venv del backend y la base `flock_e2e`. Levanta sus propios servidores en los puertos 8001/5174, y migra y vuelve a cargar `flock_e2e` |
| Backend dentro de Docker | `docker compose exec backend python -m pytest` | |

El CI (GitHub Actions) corre todo en cada push: ruff, pytest con el mínimo de cobertura, eslint, tsc, Vitest con cobertura y Playwright.

**[`docs/testing.md`](docs/testing.md)** (en inglés) mapea cada archivo de tests con lo que cubre, relaciona cada criterio de aceptación con su test y explica cómo correr un test puntual.

### Variables de entorno

Todas están en [`.env.example`](.env.example). Docker Compose define las suyas y no lee `.env`.

| Variable | Descripción | Ejemplo |
|---|---|---|
| `DJANGO_SECRET_KEY` | Clave de firma criptográfica de Django. En producción, un valor largo y aleatorio. | `change-me-in-production` |
| `DJANGO_DEBUG` | Modo debug, API navegable y cookies sin `Secure`. `False` en producción. | `True` |
| `DJANGO_ALLOWED_HOSTS` | Hosts que sirve Django, separados por coma. | `localhost,127.0.0.1,backend` |
| `DATABASE_URL` | URL de PostgreSQL de la base de la app. | `postgres://flock:flock@localhost:5432/flock` |
| `CSRF_TRUSTED_ORIGINS` | Orígenes que pueden hacer requests protegidos por CSRF (el frontend). | `http://localhost:5173` |
| `AUTH_THROTTLE_RATE` | Máximo de intentos de login/registro por cliente (sintaxis de DRF). | `10/min` |
| `MEDIA_ROOT` | *(opcional)* Carpeta de las fotos de perfil y de las imágenes de los tweets. Por defecto `backend/media/` (en Docker, un volumen). | `/var/flock/media` |
| `VITE_API_PROXY_TARGET` | Hacia dónde el servidor de Vite redirige `/api`. | `http://localhost:8000` |
| `E2E_DATABASE_URL` | Base que la suite de Playwright borra y vuelve a cargar en cada corrida. | `postgres://flock:flock@localhost:5432/flock_e2e` |

### Credenciales de prueba

Todos los usuarios del seed tienen la contraseña **`password123`**.

| Email | Username | Notas |
|---|---|---|
| `demo@flock.dev` | `demo` | Timeline completo y notificaciones sin leer. Todavía no sigue a `marta` ni a `lucia`, así podés probar seguir a alguien. |
| `ana@flock.dev` | `ana` | Frontend engineer; sigue y menciona a `demo` |
| `juan@flock.dev` | `juan` | Backend engineer |

Otros: `marta`, `lucas`, `sofia`, `diego`, `valen`, `tomas`, `camila`, `nico`, `lucia` (todos `@flock.dev`).

---

## Decisiones técnicas

### Stack: por qué Django + DRF + React

- **Django + DRF.** Django trae lo que este challenge necesita: ORM con migraciones, hasheo de contraseñas, sesiones, protección CSRF, admin y cliente de tests. DRF suma serializers, permisos, paginación y rate limiting. Con menos infraestructura que escribir y mantener, el tiempo se fue a features y tests.
- **Por qué no FastAPI.** Es más liviano y async, pero SQLAlchemy, Alembic, autenticación, sesiones y fixtures de test habría que armarlos a mano. Es más código propio para escribir y cubrir con tests, sin ningún beneficio a esta escala.
- **Por qué no Java / Spring Boot.** Java es el background del autor, y Spring Boot es excelente para servicios grandes y de larga vida. Para un alcance de 72 horas habría costado mucha más ceremonia:
  - entidades, DTOs y mappers;
  - repositorios y la cadena de filtros de seguridad;
  - configuración verbosa y ciclos de build/test más lentos.

  Con Python el ciclo de iteración es más corto (editar → testear en segundos), y eso también hace más rápido dirigir y revisar el desarrollo asistido por IA. El stack no se evalúa; la ejecución sí, así que elegimos lo que maximizaba la ejecución en el tiempo disponible.
- **React + TypeScript + Vite + TanStack Query + Tailwind.**
  - TypeScript deja explícito el contrato de la API (`src/api/types.ts`).
  - TanStack Query resuelve caché, scroll infinito, polling y actualizaciones optimistas.
  - Tailwind hace natural el mobile-first: las clases sin prefijo son los estilos de celular, y `sm:`/`lg:` agregan los layouts más grandes encima.
- **PostgreSQL.** Es relacional y nos da lo que aprovechamos: índices parciales, constraints únicos con `NULLS NOT DISTINCT` y check constraints.

### Arquitectura

```
backend/apps/
  accounts/       User propio (login por email, @username), endpoints de auth, sesión que devuelve 401
  tweets/         Tweet, Like, parser de menciones, consultas del timeline
  social/         grafo de follows, perfiles, seguidores/seguidos, búsqueda, sugerencias
  notifications/  modelo Notification + servicios (follow/like/mención), lista/no leídas/marcar leídas
  core/           clases de paginación, health check, comando seed
frontend/src/
  api/            cliente fetch tipado (maneja CSRF) + un módulo por recurso
  features/       auth, tweets, profile, search, notifications (página + sus componentes)
  components/     UI compartida y el layout responsive
```

- **Vistas finas y reglas de negocio en `services.py`.** Seguir, dar like, crear un tweet con sus menciones, y notificar o retirar una notificación son funciones comunes. Se testean sin HTTP y el seed las reutiliza. No hay señales de Django: los efectos secundarios quedan explícitos donde se llaman.
- Cada feature empezó como una **spec escrita** en [`docs/specs/`](docs/specs) (contrato de API, reglas, criterios de aceptación y, después, una sección de UI) antes de cualquier test o código. Ver el [documento de diseño](docs/superpowers/specs/2026-12-18-twitter-clone-design.md) y el [plan de implementación](docs/superpowers/plans/2026-12-18-twitter-clone.md).

### Timeline y grafo de follows

- **Grafo de follows:** una tabla `Follow(follower → following)`, que es una lista de aristas dirigidas.
  - Un constraint único en `(follower, following)` evita duplicados, y un check constraint en la base prohíbe seguirse a uno mismo.
  - Un índice en `(following, created_at)` resuelve "mis seguidores, los más nuevos primero".
- **Timeline: fan-out on read** (se calcula al leer). Una sola consulta, resuelta con un índice `(author_id, created_at DESC, id DESC)`:

  ```sql
  WHERE author_id = :me OR author_id IN (SELECT following_id FROM social_follow WHERE follower_id = :me)
  ORDER BY created_at DESC, id DESC
  ```

  Siempre es consistente (dejar de seguir o borrar un tweet se refleja en el momento), no necesita workers en segundo plano y es rápido a este tamaño.
- **Engagement en la misma consulta.** `like_count` y `liked_by_me` son anotaciones SQL (`COUNT` + `EXISTS`), así que no hay consultas N+1. Hay tests que verifican la cantidad de queries.
- **Paginación por cursor** (los más nuevos primero; los empates se ordenan por `id`). El cursor guarda una posición sobre `created_at`, así que los tweets que se publican mientras scrolleás no pueden correr las páginas siguientes: el scroll infinito nunca muestra tweets repetidos ni salteados (con offset pasaría). Hay un test que inserta un tweet entre dos pedidos de página. Las notificaciones usan la misma paginación por cursor, por el mismo motivo.
- **Cómo escalaría:** fan-out on **write** (timelines precalculados por usuario, por ejemplo listas en Redis) para cuentas comunes, con un **híbrido** para cuentas famosas, cuyos tweets se mezclarían al leer. Eso requiere workers asíncronos más backfill y limpieza al seguir, dejar de seguir y borrar. A este tamaño no vale la pena, así que queda documentado en lugar de construido.

### Autenticación

- **Autenticación propia por sesión sobre el framework de auth de Django**, sin ningún servicio de autenticación de terceros.
  - `email` es el identificador de login y `username` es el nombre público. Los dos son únicos sin distinguir mayúsculas (índices únicos sobre `LOWER()`).
  - Las contraseñas se hashean con PBKDF2 y pasan por los validadores de Django (largo, contraseñas comunes, solo números, similitud).
- **Cookie de sesión httpOnly** (`SameSite=Lax`, `Secure` fuera de debug). El token nunca es legible desde JavaScript, a diferencia de un JWT en `localStorage`, y el logout realmente termina la sesión en el servidor.
- **CSRF:** la SPA lee la cookie `csrftoken` y la devuelve en el header `X-CSRFToken` en los requests que modifican datos, incluidos login y registro. El setup de desarrollo es de un solo origen (proxy de Vite), así que no hay CORS.
- **401 vs 403:** una pequeña subclase de `SessionAuthentication` hace que DRF responda **401** a los requests anónimos. La SPA trata cualquier 401 como "sesión vencida": limpia el estado, redirige a `/login` y después te devuelve a la página donde estabas.
- **Protección contra fuerza bruta:** login y registro tienen rate limiting (`10/min` por defecto). Los errores de login son genéricos, así que no revelan si un email está registrado.
- **Por qué no JWT:** habría que decidir dónde guardarlo (exposición a XSS), rotar refresh tokens y mantener una lista de revocación, que es complejidad que una app web de un solo origen no necesita.

### Notificaciones (bonus): decisiones de diseño

El enunciado lo deja "intencionalmente ambiguo". Qué decidimos y por qué (el detalle completo está en la [spec 07](docs/specs/07-notifications.md)):

- **Eventos:** nuevo seguidor, like en tu tweet y @mención en un tweet nuevo.
- **Sin autonotificaciones:** darle like a tu propio tweet o mencionarte a vos mismo no genera nada.
- **Sin duplicados:** un constraint único en `(recipient, actor, verb, tweet)` con `NULLS NOT DISTINCT`, así like → unlike → like no puede generar dos notificaciones.
- **Deshacer retira:** dejar de seguir o sacar el like borra la notificación, y borrar un tweet borra en cascada sus notificaciones.
- **Las menciones** usan la misma regex en backend y frontend, tienen un máximo de 10 por tweet (anti-spam) y solo notifican a usuarios existentes.
- **Entrega por polling** (el contador de no leídas cada 30 s), no WebSockets/SSE. Es más simple de operar (sin servidor ASGI ni conexiones abiertas) y de testear, y una demora de 30 s está bien para este producto.
- **Estado de lectura:** abrir la página marca como leído todo **hasta la notificación más nueva que cargó**. El límite es la fecha de esa notificación (`up_to`), no su id, porque los ids no tienen por qué seguir el orden del tiempo. Una que llegue mientras tanto queda sin leer. En esa visita, las filas nuevas siguen resaltadas.

### Estrategia de testing

| Capa | Herramientas | Qué cubre |
|---|---|---|
| Unitarios de backend | pytest, factory_boy | Constraints de modelos (unicidad sin distinguir mayúsculas, auto-follow, tweets vacíos), validadores, parser de menciones, servicios (idempotencia, notificaciones), seed |
| Integración de backend | `APIClient` de DRF contra PostgreSQL real | Cada endpoint: camino feliz, 400/401/403/404/429, paginación correcta, cantidad de queries |
| Backend estilo E2E | `APIClient(enforce_csrf_checks=True)` | csrf → registro → me → logout → login → me, pasando por la sesión y el CSRF reales |
| Integración de frontend | Vitest, Testing Library, MSW | Rutas y providers reales contra una red simulada: login/registro/redirecciones/sesión vencida, publicar (incluido el conteo de emoji), paginación del timeline, likes optimistas con rollback, follow, búsqueda, notificaciones, polling del contador |
| End-to-end | Playwright (Django + Vite + PostgreSQL reales) | Registro → logout → login; publicar; seguir desde la búsqueda → tweets en el home; like; contador de notificaciones; navegación en **tamaño celular** |

El test de Playwright en tamaño celular encontró un bug real que jsdom no podía ver: la navegación inferior estaba oculta en celulares. Se arregló en su propio commit.

### Autocompletado de @menciones

- **Sugerencias:** al escribir `@algo` en el compositor se abre una lista con hasta 5 usuarios que coinciden, usando la búsqueda de usuarios existente, con los que empiezan con lo escrito primero. Espera 150 ms entre teclas y nunca muestra resultados de un término viejo.
- **La misma regla que el backend:** el disparador usa la regla de límites del parser de menciones del backend, así `a@b.com` nunca la abre, y lo que elegís es exactamente lo que va a notificar.
- **Accesible:** sigue el patrón **combobox** de ARIA (`aria-expanded`, `aria-activedescendant`, `role="listbox"`/`option`). ↑/↓ para moverse, Enter/Tab para elegir, Escape para cerrar; también se elige con un click.
- **Resaltado en vivo:** las menciones se ponen **azules mientras escribís**, como en X. Un textarea no puede colorear parte de su texto, así que una capa `aria-hidden` dibuja el mismo texto detrás de un textarea transparente. Una única función `splitMentions()` maneja este resaltado y los links del tweet publicado, así lo que se ve azul es exactamente lo que termina siendo link.

### Búsqueda de tweets

- **Pestañas Personas / Tweets** en la pantalla de búsqueda, con la pestaña guardada en la URL.
- **Búsqueda de texto completo:** los tweets se buscan con la búsqueda de texto completo de PostgreSQL (`websearch_to_tsquery`) y la configuración **`simple`**, que no depende del idioma. Encuentra palabras enteras sin importar mayúsculas, y acepta `"frases exactas"`, `OR` y `-excluir`. Español e inglés se comportan igual.
- **Indexada:** un **índice GIN** sobre `to_tsvector('simple', text)`. Un test corre `EXPLAIN` y verifica que el plan lo usa, así la consulta y el índice no pueden desincronizarse.
- **Resultados:** tweets de todos los usuarios, del más nuevo al más viejo, con paginación por cursor, con likes, guardados e imágenes y sin consultas extra.
- **Trade-off:** no encuentra pedazos de palabras ni errores de tipeo. A escala agregaríamos índices de trigramas o un motor de búsqueda.

### Modo oscuro

- **Sistema / Claro / Oscuro** en el menú de cuenta. *Sistema* (el default) sigue `prefers-color-scheme` en vivo. La elección se guarda en `localStorage`.
- **Tokens de color semánticos:** los componentes nunca usan colores neutros fijos. Usan tokens (`surface`, `muted`, `line`, `fg`, `fg-muted`, …) definidos como variables CSS, con un valor claro y otro oscuro (`src/index.css`), y expuestos a Tailwind con soporte de opacidad. Un test unitario escanea el código y falla ante cualquier `bg-white` o `text-slate-*` fijo, así un componente nuevo no puede romper el modo oscuro.
- **Sin destello:** un script inline en `index.html` aplica el tema antes del primer pintado. Un test de Playwright verifica el color de fondo real con el navegador en modo oscuro.

### Guardados (bookmarks)

- **Privados, como en X:** no hay contador público ni notificación. `bookmarked_by_me` es una anotación `EXISTS` en la misma consulta que el resto del tweet, así que solo refleja lo que guardó quien está mirando.
- **Orden de guardado:** `GET /api/bookmarks/` lista los tweets por **cuándo los guardaste**, no por cuándo se publicaron. La paginación por cursor va sobre la fecha del guardado, así que guardar más tweets mientras scrolleás nunca repite filas.
- **Idempotentes:** los toggles (`POST`/`DELETE /api/tweets/{id}/bookmark/`) se pueden repetir sin efecto. Borrar un tweet lo saca de todas las listas de guardados.
- **Dónde se encuentra:** un ítem en la barra lateral en tablet y desktop, y en el menú de cuenta en celular, para que la barra inferior siga con 4 íconos.

### Fotos de perfil e imágenes en tweets

- **Subida:** `PUT /api/auth/me/avatar/` (multipart). Pillow decodifica los bytes reales, así que no se confía en la extensión: solo se aceptan JPEG, PNG y WebP de hasta 2 MB.
- **Procesamiento:** se aplica la orientación EXIF, se aplana la transparencia y se recorta cuadrada desde el centro. Se guarda en **dos versiones JPEG**:
  - 96 px para feeds, listas y menús, de unos pocos KB;
  - 800 px para el encabezado del perfil y la vista ampliada, nítida en pantallas de alta densidad.
- **Payloads:** cada usuario que devuelve la API trae `avatar_url` y `avatar_large_url`, que salen de la misma fila, así que no hay consultas extra.
- **Almacenamiento:** los archivos van a disco local a través de la capa de storage de Django y se sirven en `/media/` (el proxy de Vite lo reenvía igual que `/api`; en Docker quedan en un volumen). No hace falta ninguna cuenta en la nube, así que el Runbook sigue sin configuración. **En producción** se apunta el storage por defecto a S3 o a un almacenamiento compatible con `django-storages`. Es un cambio de configuración, no de código.
- **Limpieza:** los archivos viejos se borran recién después del commit en la base, así que un request que falla nunca pierde la foto actual.
- **Imágenes en tweets (bonus):**
  - **Publicar:** una imagen por tweet, con `POST /api/tweets/` en multipart (para tweets solo de texto sigue funcionando JSON). Un tweet puede ser texto, imagen o ambos, y un check constraint en la base exige "texto o imagen".
  - **Procesamiento:** el mismo pipeline compartido (`apps/core/images.py`), con un límite de 5 MB. La imagen se achica para que su lado más largo mida como máximo 1600 px, **sin recortar**.
  - **Layout:** la API devuelve `image: {url, width, height}`, así las tarjetas reservan el espacio exacto antes de que cargue la imagen (sin saltos de layout).
  - **Borrado:** al borrar el tweet se borra el archivo, después del commit.

### Trade-offs y limitaciones conocidas

- No hay respuestas, retweets, citas, hashtags, mensajes directos, verificación de email, recuperación de contraseña ni cambio de username (fuera de alcance). Los tweets llevan como máximo una imagen, y todavía no se puede cargar texto alternativo.
- Las notificaciones se consultan por polling, no se empujan.
- La búsqueda de **personas** usa `ILIKE '%q%'`, que no puede usar un índice B-tree. A escala agregaríamos un índice GIN con `pg_trgm`. La de **tweets** es de texto completo e indexada, pero solo encuentra palabras enteras.
- Elegimos fan-out on read por consistencia y simplicidad (arriba está cómo escalaría).
- El setup de Docker es un stack de **desarrollo** (`runserver` de Django y el servidor de desarrollo de Vite). En producción usaríamos gunicorn detrás de un reverse proxy, un build estático del frontend, `DEBUG=False` y secretos reales.
- El contador de likes se calcula con `COUNT` en cada lectura. Con mucho tráfico, el siguiente paso sería un contador desnormalizado.

---

## Herramientas de IA y cómo las usamos

El proyecto se construyó con **Claude Code** (la CLI de programación agéntica de Anthropic) usando el modelo **Claude Opus 5.5** (`claude-opus-5-5`), dirigido por el autor. El flujo de trabajo:

1. **Brainstorming → documento de diseño.** El challenge se convirtió en un diseño mediante una sesión de preguntas y respuestas: stack, transporte de auth, modelo de timeline, features bonus y semántica de las notificaciones. Un agente revisor independiente leyó el diseño como si fuera a construirlo y marcó los huecos; las respuestas volvieron al [documento de diseño](docs/superpowers/specs/2026-12-18-twitter-clone-design.md).
2. **Plan de implementación.** El diseño se convirtió en un [plan de 23 tareas](docs/superpowers/plans/2026-12-18-twitter-clone.md) con las interfaces fijadas (nombres, firmas, formato de los payloads), los tests exactos de cada tarea y una lista de "foco de revisión" con los casos borde que más probablemente le fallen a un usuario real (estabilidad del cursor, identidad sin distinguir mayúsculas, largo con emoji, doble click, sesión vencida).
3. **Ejecución guiada por specs y por tests.** Para cada feature: commit de la spec, commit de los tests que fallan y después commit de la implementación que los hace pasar. Por eso el historial alterna `docs(spec)`, `test(...)` y `feat(...)`.
4. **Revisión humana.** El autor tomó las decisiones de producto y arquitectura, revisó los commits y dirigió las correcciones. Los desvíos respecto del plan quedaron registrados como decisiones explícitas.

### Estrategia de ejecución: por qué no usamos un subagente por tarea

Claude Code puede trabajar con **desarrollo guiado por subagentes**: cada tarea la implementa un agente nuevo, y otro agente revisor la aprueba antes de pasar a la siguiente. **Ese sería el setup ideal**, porque da:

- **Contexto nuevo en cada tarea:** las últimas tareas no corren sobre un contexto largo y compactado, así que no se desvían de las decisiones del principio.
- **Una revisión independiente en cada tarea:** los errores se detectan antes de que las tareas siguientes se construyan encima.
- **Paralelismo:** las tareas independientes se pueden trabajar al mismo tiempo.

**No** lo usamos, por **costo y tiempo**. Cada subagente vuelve a leer el código desde cero, lo que cuesta unas 2–3 veces más tokens y más tiempo real, y esto se hizo con una suscripción individual dentro de una ventana de 72 horas.

En cambio, el plan se ejecutó **inline**, en una sola sesión de agente, y lo compensamos con:

- un plan completamente especificado, con las interfaces fijadas;
- TDD estricto como control en cada tarea (cada test se vio fallar antes de que existiera el código);
- un registro de avance que sobrevive a la compactación del contexto;
- una revisión final de todo el código, hecha por un agente con contexto nuevo.

Con más presupuesto pasaríamos a la ejecución con subagentes sin cambiar el plan.
