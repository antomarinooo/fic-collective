# Fic Collective

> Una biblioteca privada y lector de EPUB para fanfiction, que funciona en tu propio dispositivo.

[English](README.md) · **Español**

Fic Collective te ayuda a llevar el registro de lo que lees, lo que quieres leer y lo que te encantó. Importa tus fics, organízalos con etiquetas y colecciones, léelos en el lector de EPUB integrado y guarda todo en tu dispositivo: sin cuentas, sin servidor y sin rastreo.

Es una aplicación web estática (HTML, CSS y JavaScript puros, **sin paso de compilación**) que se puede instalar como PWA y funciona sin conexión.

## Características

**Biblioteca**
- Estados de lectura: *To Read, Potential Reading, Reading, Re-reading, Completed, On Hold, Lost Interest, Abandoned*.
- Vistas en cuadrícula, tarjetas y lista, orden y filtros avanzados (etiquetas, exclusiones, número de palabras, completitud, EPUB disponible, etc.).
- Metadatos por obra: fandom, ships, personajes, clasificación, advertencias, serie, notas, prioridad, favoritos y propiedades personalizadas.
- Colecciones inteligentes creadas con un constructor de consultas avanzado.
- Colecciones manuales con subcolecciones y un gestor de etiquetas (renombrar, combinar, color, grupos).
- Detección de duplicados y herramientas de limpieza.

**Importación**
- Archivos EPUB, HTML de AO3 y PDF (los metadatos se leen automáticamente).
- Conversión de HTML de AO3 a EPUB.
- Importación desde exportaciones de Notion y desde carpetas públicas de Google Drive.

**Lector**
- Lector de EPUB integrado con modo por páginas y modo desplazamiento.
- Temas claro, oscuro y sepia; control de fuente, tamaño, interlineado, márgenes y ancho.
- Resaltados de varios colores, notas, marcadores, búsqueda dentro del libro y cambio de página arrastrando.
- Progreso de lectura, estimación de tiempo, pantalla completa y bloqueo de apagado de pantalla.

**Estadísticas y descubrimiento**
- Historial de lectura, meta anual, «Reading now», sugerencias y «Worth revisiting».
- Detección de capítulos nuevos para obras enlazadas a AO3 (mediante la extensión AO3 Companion o un proxy CORS opcional).

**Tus datos, tu dispositivo**
- Todo se guarda localmente en el navegador (IndexedDB).
- Copia de seguridad, restauración y exportación (incluyendo notas y resaltados) en archivos que tú controlas.
- Cinco temas de la app (default, paper, ocean, rose, night) y selector claro/oscuro.

## Empezar

No hace falta instalar nada ni compilar.

### Ejecutar en local

Abrir `index.html` directamente en el navegador funciona, pero se recomienda un servidor local para que el service worker (modo sin conexión / instalar como app) pueda ejecutarse:

```bash
# sirve cualquier servidor estático, por ejemplo:
python3 -m http.server 8000
# y abre http://localhost:8000
```

### Publicar en GitHub Pages

1. Sube este repositorio a GitHub.
2. Ve a **Settings → Pages**.
3. En **Build and deployment** elige **Deploy from a branch**, selecciona `main` y la carpeta `/ (root)`, y guarda.
4. Tu app quedará disponible en `https://<tu-usuario>.github.io/<nombre-del-repo>/`.

El repositorio incluye un archivo `.nojekyll` vacío para que GitHub Pages sirva los archivos tal cual.

## Estructura del proyecto

```text
fic-collective/
├── index.html              # Estructura de la app y etiquetas <link>/<script> ordenadas
├── manifest.webmanifest    # Manifiesto PWA
├── sw.js                   # Service worker (app disponible sin conexión)
├── icons/                  # Íconos de la app (192 px, 512 px)
├── css/
│   ├── base.css            # Reset base y estilos del constructor de búsqueda
│   ├── app.css             # Tokens de diseño, layout, biblioteca, tarjetas, diálogos
│   ├── reader.css          # Lector inmersivo
│   ├── components.css      # Desplegables, etiquetas, informe de importación
│   ├── responsive.css      # Reglas responsive y ajustes de modo oscuro
│   └── collections.css     # Páginas de colecciones y gestor de etiquetas
└── js/
    ├── config.js           # Constantes, estado global, preferencias por defecto, temas
    ├── storage.js          # Capa de IndexedDB y fábrica de obras
    ├── metadata.js         # Motor de metadatos (EPUB / HTML de AO3 / PDF) y lectura de EPUB
    ├── extension-bridge.js # Puente con la extensión AO3 Companion
    ├── filtering.js        # Filtros de biblioteca y colecciones inteligentes
    ├── builder.js          # Diálogo del constructor de consultas avanzado
    ├── library-data.js     # Valoraciones, migraciones, exportar notas, historial, capítulos nuevos
    ├── views.js            # Vistas de biblioteca, panel de fin de lectura, «Reading now»
    ├── suggestions.js      # Sugerencias y estadísticas del perfil
    ├── import.js           # Acciones de importación, Notion, HTML de AO3 → EPUB
    ├── details.js          # Diálogo de detalles de la obra
    ├── reader.js           # Lector de EPUB
    ├── backup.js           # Copia de seguridad / restauración, pantalla completa, wake lock
    ├── dropdown.js         # Componente de desplegable personalizado
    ├── events.js           # Delegación global de eventos y acciones de la interfaz
    ├── reader-extras.js    # Colores de resaltado, arrastrar para pasar página, búsqueda
    ├── collections.js      # Colecciones, gestor de etiquetas y sus diálogos
    └── main.js             # Arranque de la aplicación
```

### Cómo está organizado el código

- **Sin bundler ni framework.** Son scripts clásicos que carga `index.html`.
- **Ámbito global compartido.** Los scripts comparten variables y funciones de nivel superior, por lo que **el orden de las etiquetas `<script>` en `index.html` importa** (va de los módulos de bajo nivel hasta `main.js`, que inicia la app).
- **Cascada de CSS.** Las hojas de estilo también dependen del orden: las últimas sobrescriben a las anteriores.
- **¿Añades un archivo?** Pon su etiqueta `<script>` / `<link>` en el lugar correcto de `index.html` y añade su ruta a la lista `SHELL` de `sw.js` para que esté disponible sin conexión.
- **¿Actualizas la caché offline?** Cambia el nombre `CACHE` en `sw.js` para forzar la actualización.

## Librerías y servicios de terceros

Se cargan desde CDN en tiempo de ejecución (la primera vez se necesita conexión):

| Recurso | Uso |
| --- | --- |
| [JSZip 3.10.1](https://stuk.github.io/jszip/) | Leer y escribir EPUB y copias de seguridad |
| [pdf.js 3.11.174](https://mozilla.github.io/pdf.js/) | Importar PDF (se carga bajo demanda) |
| [Google Fonts](https://fonts.google.com/) (Inter, Newsreader) | Tipografía de la interfaz |

## Privacidad

- Todos los datos de tu biblioteca permanecen en el almacenamiento local de tu navegador.
- No hay analítica, cuentas ni telemetría.
- La app solo usa la red para cargar las librerías anteriores y, **únicamente cuando tú lo usas**, para comprobar actualizaciones en AO3 (con la extensión o tu propio proxy) o importar desde un enlace público de Google Drive.

## Compatibilidad

Cualquier navegador moderno (Chrome, Edge, Firefox, Safari) con soporte de IndexedDB. Instalar como app y el modo sin conexión requieren HTTPS (o `localhost`).

## Contribuir

Las issues y pull requests son bienvenidas. Como no hay paso de compilación, basta con editar los archivos y recargar la página.

## Licencia

Publicado bajo la [Licencia MIT](LICENSE).
