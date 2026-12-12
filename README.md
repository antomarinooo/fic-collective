# Fic Collective

> A private, local-first library and EPUB reader for fanfiction.

**English** · [Español](README.es.md)

Fic Collective helps you keep track of what you read, what you want to read and what you loved. Import your fics, organize them with tags and collections, read them in a built-in EPUB reader and keep everything on your own device: there is no account, no server and no tracking.

It is a static web app (plain HTML, CSS and JavaScript, **no build step**) that can be installed as a PWA and works offline.

## Features

**Library**
- Reading statuses: *To Read, Potential Reading, Reading, Re-reading, Completed, On Hold, Lost Interest, Abandoned*.
- Grid, card and list views, sorting, and advanced filters (tags, exclusions, word count, completion, EPUB available, and more).
- Metadata per work: fandom, ships, characters, rating, warnings, series, notes, priority, favorites and custom properties.
- Smart collections built with an advanced query builder.
- Manual collections with subcollections, plus a tag manager (rename, merge, color, group).
- Duplicate detection and cleanup tools.

**Import**
- EPUB, AO3 HTML and PDF files (metadata is read automatically).
- AO3 HTML → EPUB conversion.
- Notion export import and public Google Drive folder import.

**Reader**
- Built-in EPUB reader with paged and scroll modes.
- Light, dark and sepia themes, font, size, line height, margin and width controls.
- Multi-color highlights, notes, bookmarks, in-book search and drag-to-turn pages.
- Reading progress, reading time estimates, full screen and screen wake lock.

**Insights**
- Reading history, a yearly reading goal, "Reading now", suggestions and "Worth revisiting".
- New-chapter detection for works linked to AO3 (through the AO3 Companion browser extension or an optional CORS proxy).

**Your data, your device**
- Everything is stored locally in the browser (IndexedDB).
- Backup, restore and export (including notes and highlights) as files you control.
- Five app themes (default, paper, ocean, rose, night) and a light/dark switch.

## Getting started

No installation or build is needed.

### Run locally

Opening `index.html` directly in a browser works, but a local web server is recommended so the service worker (offline mode / install as app) can run:

```bash
# any static server will do, for example:
python3 -m http.server 8000
# then open http://localhost:8000
```

### Deploy to GitHub Pages

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and the `/ (root)` folder, and save.
4. Your app will be available at `https://<your-user>.github.io/<repo-name>/`.

The repository includes an empty `.nojekyll` file so GitHub Pages serves the files as they are.

## Project structure

```text
fic-collective/
├── index.html              # App shell: markup and ordered <link>/<script> tags
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Service worker (offline app shell)
├── icons/                  # App icons (192 px, 512 px)
├── css/
│   ├── base.css            # Base reset and builder dialog styles
│   ├── app.css             # Design tokens, layout, library, cards, dialogs
│   ├── reader.css          # Immersive reader
│   ├── components.css      # Dropdowns, tags, import report
│   ├── responsive.css      # Responsive rules and dark-mode polish
│   └── collections.css     # Collections and tag manager pages
└── js/
    ├── config.js           # Constants, global state, default preferences, themes
    ├── storage.js          # IndexedDB layer and work factory
    ├── metadata.js         # Metadata engine (EPUB / AO3 HTML / PDF) and EPUB parsing
    ├── extension-bridge.js # AO3 Companion extension bridge
    ├── filtering.js        # Library filtering and smart collections
    ├── builder.js          # Advanced query builder dialog
    ├── library-data.js     # Ratings, migrations, notes export, history, new chapters
    ├── views.js            # Library views, end-of-reading panel, "Reading now"
    ├── suggestions.js      # Suggestions and profile insights
    ├── import.js           # Import actions, Notion import, AO3 HTML → EPUB
    ├── details.js          # Work details dialog
    ├── reader.js           # EPUB reader
    ├── backup.js           # Backup / restore, full screen, wake lock
    ├── dropdown.js         # Custom dropdown component
    ├── events.js           # Global event delegation and UI actions
    ├── reader-extras.js    # Highlight colors, drag-to-turn, in-book search
    ├── collections.js      # Collections, tag manager and their dialogs
    └── main.js             # Application bootstrap
```

### How the code is organized

- **No bundler, no framework.** Files are plain classic scripts loaded by `index.html`.
- **Shared global scope.** The scripts share top-level variables and functions, so **the order of the `<script>` tags in `index.html` matters** (it goes from low-level modules to `main.js`, which starts the app).
- **CSS cascade.** Stylesheets are also order-dependent: later files override earlier ones.
- **Adding a file?** Add its `<script>` / `<link>` tag in the right place in `index.html` and add its path to the `SHELL` list in `sw.js` so it is available offline.
- **Updating the offline cache?** Change the `CACHE` name in `sw.js` when you want to force-refresh cached files.

## Third-party libraries and services

Loaded from CDNs at runtime (an internet connection is needed the first time):

| Resource | Used for |
| --- | --- |
| [JSZip 3.10.1](https://stuk.github.io/jszip/) | Reading and writing EPUB and backup files |
| [pdf.js 3.11.174](https://mozilla.github.io/pdf.js/) | PDF import (loaded on demand) |
| [Google Fonts](https://fonts.google.com/) (Inter, Newsreader) | Interface typography |

## Privacy

- All your library data stays in your browser's local storage on your device.
- There are no analytics, accounts or telemetry.
- The app only reaches out to the network to load the libraries above and, **only when you use them**, to check AO3 for updates (via the companion extension or your own proxy) or to import from a public Google Drive link.

## Browser support

Any modern evergreen browser (Chrome, Edge, Firefox, Safari) with IndexedDB support. Installing as an app and offline mode require HTTPS (or `localhost`).

## Contributing

Issues and pull requests are welcome. Since there is no build step, you can edit the files and reload the page to see your changes.

## License

Released under the [MIT License](LICENSE).
