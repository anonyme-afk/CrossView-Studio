# CrossView Studio

IDE de bureau pour le développement mobile **Flutter** et **React Native / Expo** sur Windows,
avec **double aperçu en direct** : un émulateur Android réel à côté d'un simulateur iOS haute
fidélité, dans la même fenêtre.

![CrossView Studio](docs/screenshot-main.png)

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Installation](#installation)
- [Utilisation](#utilisation)
- [Moteur Android (réel)](#moteur-android-réel)
- [Moteur iOS (haute fidélité)](#moteur-ios-haute-fidélité)
- [Raccourcis](#raccourcis)
- [Compilation du .exe](#compilation-du-exe)
- [Structure du projet](#structure-du-projet)
- [Licence](#licence)

---

## Fonctionnalités

| Domaine | Détail |
| --- | --- |
| **Interface** | Layout 3 colonnes type VS Code / Xcode : barre d'activité, explorateur, éditeur, aperçu. Panneaux flottants, thème sombre « obsidienne » inspiré d'Antigravity. |
| **Fenêtre** | Barre de titre personnalisée : logo, indicateur de fichiers non sauvegardés, boutons réduire / agrandir / fermer, garde-fou avant fermeture. |
| **Langages** | Dart, TypeScript, JSX, JSON, YAML, XML, Kotlin, Java, **Swift**… tout fichier texte est éditable. |
| **Explorateur** | Arborescence interactive : création, renommage, suppression de fichiers et dossiers, filtre, rafraîchissement. |
| **Éditeur** | Monaco Editor (`@monaco-editor/react`) embarqué hors ligne, coloration Dart / TS / JSX / JSON / YAML / XML, onglets multiples, indicateur de modification. |
| **Aperçu Android** | Émulateur **réel** via le SDK Android (`adb` + `emulator`) : flux vidéo de l'écran, clics et glissements à la souris, rotation, GPS. |
| **Aperçu iOS** | Écran d'accueil natif iOS (Konsta UI) ou rendu web du projet (Flutter `web-server`, Expo web, maquette HTML) dans un cadre iPhone réaliste : Dynamic Island, barre d'état, indicateur home. |
| **Modes d'aperçu** | Android seul, iOS seul, ou les deux côte à côte. Bouton **plein écran** (Échap pour sortir). |
| **Hot Reload** | `chokidar` surveille le projet : chaque sauvegarde rafraîchit les aperçus et l'arborescence. Bouton Hot Reload manuel. |
| **Composants iOS** | Konsta UI 5.6 (Tailwind, MIT) : composants Cupertino pixel-perfect dans le simulateur. |
| **Terminal** | Tiroir rétractable redimensionnable, logs en direct Flutter / Expo / ADB / émulateur, erreurs colorées. |
| **Statut** | Barre inférieure : branche, erreurs, état de l'émulateur, orientation, type de projet, encodage. |
| **Accueil** | Écran de bienvenue façon VS Code quand aucun projet n'est ouvert : actions rapides, projets récents, URL et token de l'API agent. |
| **Disposition Live** | Vue `Aperçu → Édition → Logs` en une seule colonne empilée, bascule IDE/Live dans la barre d'outils. |
| **Pilotage par IA** | API HTTP locale (127.0.0.1) + CLI `crossview` : un agent IA peut ouvrir des projets, modifier des fichiers, lancer les aperçus, lire les logs et capturer l'écran. |

---

## Architecture

```
┌─────────────────────────── Electron ───────────────────────────┐
│  Main process (Node)                     Renderer (React)      │
│  ┌──────────────────────────┐           ┌────────────────────┐ │
│  │ android.ts  adb/emulator │◀── IPC ──▶│ Toolbar            │ │
│  │ preview.ts  dev server   │  (typed  │ FileExplorer       │ │
│  │ watcher.ts  chokidar     │  bridge) │ CodeEditor (Monaco)│ │
│  │ filesystem.ts  fs ops    │          │ PreviewPanel       │ │
│  │ ipc.ts      handlers     │          │ TerminalDrawer     │ │
│  └──────────────────────────┘          └────────────────────┘ │
└────────────────────────────────────────────────────────────────┘
```

- **`electron/main.ts`** : création de la fenêtre, options en ligne de commande
  (`crossview-studio <dossier>`), mode capture pour la documentation.
- **`electron/preload.ts`** : pont `contextBridge` exposant `window.crossView`
  (aucun accès Node direct au renderer, `contextIsolation` activé).
- **`electron/services/*`** : services du processus principal (Android, preview, watcher,
  système de fichiers, logging, IPC).
- **`electron/shared/types.ts`** : contrats TypeScript partagés entre processus.
- **`src/*`** : interface React (composants, hooks, thème Tailwind v4, configuration Monaco).

La sécurité est assurée par : `contextIsolation: true`, `nodeIntegration: false`,
aucune commande shell interprétée (les processus sont lancés sans `shell`), et une
validation des chemins pour toutes les opérations de fichiers.

---

## Installation

Prérequis : **Node.js 20+**, **npm**.

```bash
git clone https://github.com/anonyme-afk/CrossView-Studio.git
cd CrossView-Studio
npm install
npm run dev        # mode développement (Vite + Electron)
```

Pour tester l'interface sans Electron :

```bash
npm run build:renderer
```

---

## Utilisation

1. **Ouvrir un dossier** avec le bouton de la barre supérieure (un projet Flutter,
   React Native/Expo ou une maquette HTML).
2. Le type de projet est détecté automatiquement et affiché à côté du nom.
3. Cliquez un fichier dans l'explorateur pour l'éditer dans Monaco.
4. **Lancer la Build / Preview** démarre le serveur de preview iOS (et l'émulateur Android
   s'il est disponible), puis lance l'application sur l'émulateur.
5. Chaque sauvegarde déclenche le rechargement des aperçus.

On peut aussi ouvrir un projet directement en ligne de commande :

```bash
crossview-studio "C:\\chemin\\vers\\mon_projet" --preview-dir "C:\\chemin\\vers\\mon_projet\\web"
```

---

## Moteur Android (réel)

Le panneau Android n'est pas une simulation : il pilote le SDK Android installé sur la machine.

| Action | Implémentation |
| --- | --- |
| Découverte du SDK | `ANDROID_HOME` / `ANDROID_SDK_ROOT`, puis chemins standards (`%LOCALAPPDATA%\\Android\\Sdk`, …) |
| Liste des AVD | `emulator -list-avds` |
| Démarrage | `emulator -avd <nom> -no-boot-anim -gpu auto` |
| Appareils | `adb devices -l` |
| Flux vidéo | `adb exec-out screencap -p` (PNG) rafraîchi périodiquement |
| Clic / défilement | `adb shell input tap` / `input swipe`, coordonnées mises à l'échelle sur la taille réelle |
| Rotation | `adb shell settings put system user_rotation` |
| GPS | `adb emu geo fix <longitude> <latitude>` |
| Capture d'écran | `screencap` puis enregistrement PNG via boîte de dialogue |
| Lancement de l'app | `flutter run -d <device>` (Flutter) ou installation APK + `am start` (React Native) |

> Si le SDK Android n'est pas installé, le panneau affiche la liste des éléments manquants
> et reste inactif : les autres parties de l'IDE continuent de fonctionner normalement.

---

## Moteur iOS (haute fidélité)

Il n'existe pas de simulateur iOS officiel sous Windows : CrossView Studio affiche donc un
rendu web du projet dans un cadre iPhone reproduisant Cupertino (≈ 90 % visuel/comportemental,
pas un runtime iOS réel).

- Flutter : `flutter run -d web-server --web-port <libre> --dart-define=CROSSVIEW_PLATFORM=ios`
- Swift / Xcode : page informative (l'édition fonctionne, l'aperçu natif exige macOS + Xcode)
- Expo / React Native : `npx expo start --web --port <libre>`
- Maquette HTML : serveur statique interne (sert `index.html` et ses ressources)

Sans projet lancé, le cadre affiche un **écran d'accueil iOS natif** construit avec
[Konsta UI](https://konstaui.com) (MIT, look iOS 26) : navigation, recherche, listes,
interrupteurs, curseur, feuille modale et barre d'onglets. Le GPS du panneau d'aperçu y est
aussi reflété en direct.

Le cadre reproduit : Dynamic Island (iPhone 16/15 Pro), encoche, barre d'état iOS
(heure, réseau, Wi-Fi, batterie), indicateur home, et les dimensions réelles des appareils
proposés dans le sélecteur (iPhone 16 Pro, iPhone 16, iPhone SE, Pixel 9, Pixel 7).

---

## Piloter l'IDE par IA

CrossView Studio démarre une **API locale** (`http://127.0.0.1:47823`) protégée par un token.
Elle permet à un agent IA, un script ou un humain de tout piloter depuis un terminal :

```bash
# Depuis un terminal, avec l'application ouverte :
crossview status                 # projet, fichiers ouverts, logs récents
crossview open "C:\mon_projet"   # ouvrir un dossier
crossview preview start          # lancer l'aperçu iOS
crossview build                  # aperçu + lancement sur l'émulateur Android
crossview logs --follow          # suivre les logs en direct
crossview screenshot --save shot.png   # capturer la zone d'aperçu
crossview android gps 48.85 2.35  # envoyer une position GPS
crossview api POST /file/save '{"path":"…","content":"…"}'
```

Équivalent en appel direct :

```bash
curl -H "Authorization: Bearer <token>" http://127.0.0.1:47823/state
```

Le token et l'URL sont écrits dans `%APPDATA%\CrossView Studiogent.json`
(également affichés sur l'écran d'accueil). L'API écoute uniquement sur `127.0.0.1`.

Routes principales : `GET /state`, `GET /tree`, `POST /open`, `POST /file/save`,
`POST /preview/start`, `POST /build`, `POST /reload`, `GET /screenshot`,
`GET /logs`, `GET /events` (SSE), `/android/*`. Un `GET /` liste toutes les routes.

## Raccourcis

| Raccourci | Action |
| --- | --- |
| `Ctrl+S` | Sauvegarder le fichier actif |
| `Ctrl+Shift+S` | Sauvegarder tous les fichiers modifiés |
| `Ctrl+Shift+R` | Hot Reload manuel |
| `Échap` | Quitter le plein écran de l'aperçu |
| Double-clic sur un fichier | Renommer |

---

## Compilation du .exe

```bash
npm run build      # typecheck + renderer + main/preload
npm run dist       # installeur NSIS
npm run dist:dir   # version non empaquetée (release/win-unpacked)
```

Artefacts produits dans `release/` :

- `CrossView-Studio-Setup-1.0.0.exe` : installeur Windows (raccourcis bureau et menu Démarrer)

La cible portable (`--win portable`) peut être demandée via `npx electron-builder --win portable`.

L'icône de l'application est générée par `node scripts/make-icon.mjs` (PNG + ICO multi-tailles,
sans dépendance externe) et stockée dans `build/`.

---

## Structure du projet

```
CrossView Studio/
├─ electron/
│  ├─ main.ts                  Fenêtre, options CLI, mode capture
│  ├─ preload.ts               Pont contextBridge typé
│  ├─ shared/types.ts          Types partagés main <-> renderer
│  └─ services/
│     ├─ ipc.ts                Enregistrement des canaux IPC
│     ├─ android.ts            Moteur Android (adb, emulator, GPS, input)
│     ├─ preview.ts            Serveur de preview iOS (Flutter/Expo/statique)
│     ├─ watcher.ts            Surveillance de fichiers (chokidar)
│     ├─ filesystem.ts         Arborescence et opérations fichiers
│     ├─ shell.ts              Exécution de commandes, détection PATH
│     └─ logger.ts             Journal centralisé vers le renderer
├─ src/
│  ├─ App.tsx                  Shell de l'IDE (workbench)
│  ├─ components/              Toolbar, FileExplorer, CodeEditor, PreviewPanel,
│  │                           DeviceFrames, TerminalDrawer, StatusBar, ActivityBar, Logo
│  ├─ hooks/useIde.ts          État central (projet, fichiers, logs, moteurs)
│  ├─ lib/                     Pont typé, configuration Monaco, utilitaires
│  └─ index.css               Thème Tailwind v4 (palette + composants)
├─ samples/hello_flutter/      Projet Flutter de démonstration (avec maquette web)
├─ scripts/
│  ├─ copy-monaco.mjs          Copie Monaco dans public/ (éditeur hors ligne)
│  └─ make-icon.mjs            Génération de l'icône PNG/ICO
├─ build/icon.ico              Icône Windows
├─ docs/                       Captures d'écran
├─ electron-builder.json       Configuration de packaging Windows
└─ vite.config.ts              Build renderer + main + preload
```

---

## Licence

MIT © CrossView Studio
