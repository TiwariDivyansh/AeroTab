# AeroTab — a brighter web

Bring back the optimistic, glossy, nature-meets-technology look of the late 2000s. AeroTab is a lightweight, local-first Frutiger Aero experience for Chromium browsers.

**v2.5 design preview** — no store installation required.

## A calmer browser, not just a new tab

- An artwork-first new tab: curated classic Aero imagery, glass controls, a crystal analog or digital clock, and search. Fresh installations contain no preinstalled shortcuts.
- Three layout presets (Essentials, Aero Desktop and Scenery), individual display controls, adjustable clock size, content alignment, and background tint.
- Add, edit, reorder, hide or remove quick links. Presets do not delete your personal data.
- Explore 11 scenes from the original wallpaper collection and six original, hand-coded living worlds. Open the wide artwork studio to see your active scenery, browse larger scene thumbnails, filter by aesthetic, or launch an uncluttered scenic view. Image fit and alignment follow you into the Reader, sidebar, and toolbar; each aesthetic changes the color of the glass materials too.
- A personal artwork library: import multiple favorite images, associate each with a world palette and sound, and use the same scenery in the new tab, Aero Reader and toolbar.
- Subtle bubbles, light, and interactive water ripples; turn motion down or off and hide the interface in scenic mode.
- Five locally synthesized ambient soundscapes with optional world-matching, the inherited music collection in the development preview, and the option to play your own audio file.
- Aero Companion: a persistent browser sidebar with shared scenery, ambience, search, tasks, notes and quick links. Open it on demand; it never opens automatically.
- A focus workspace with tasks, notes and journal, plus optional city weather and customizable search.
- Seven standalone browser appearance themes: Crystal Glass, Midnight Aurora, Aquamarine, Evergreen, Metro, Lotus and Dorfic.
- Aero Lens: optional ambient website styling with soft halo, Aero glass or glossy control finishes, seven palettes that can automatically match your chosen world, per-site exceptions and independent site appearances. Deeper Google and YouTube skins are also available.

No account, analytics, build framework, or runtime dependencies. Existing settings are migrated where possible.

## Try it

### Install the extension (Chrome 116+ or compatible Chromium browser)

1. Download this repository as a ZIP and extract it, or clone it locally.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable Developer mode, click **Load unpacked**, and select the AeroTab repository folder.
4. Open a new tab. Choose a world, sound, or your settings from the bottom dock.

To use the browser's own new tab again, disable AeroTab in Extensions.

### Build the lightweight original-only edition

Run `npm run package` (Node.js 20+). It produces `dist/AeroTab-2.5.0-original.zip` (under 150 KB) plus seven companion theme ZIPs. Extract the extension ZIP and select its folder in **Load unpacked**. This edition contains six original living worlds, five original soundscapes, our transparent icon and all browser features; it deliberately excludes the inherited artwork and music whose redistribution terms still need verification. You can import your own wallpaper collection and audio locally. The full development preview keeps the classic gallery.

### Preview without installing

With Node.js 20 or newer, from the repository folder:

```sh
npm run preview
```

Open the generated `preview.html` in your browser. Alternatively run `npm run dev` and open the displayed local URL. The standalone preview does not support extension permissions, the companion sidebar or the toolbar popup.

### Match the browser frame

The companion themes are separate packages, not required by the extension. Choose one of the seven folders inside `browser-themes/` and load it via **Load unpacked** (or extract the matching theme ZIP). Chromium controls which native browser surfaces can be themed. Restore your previous or default browser appearance from the browser settings.

## Browse with AeroTab

Open the toolbar popup on any normal website. Start an ambient session, enable Aero Lens for that site or all websites, choose a glass finish, and select a glass color or let Aero Lens match your world automatically. The stronger glass and glossy finishes add specular edges to supported native controls and header surfaces without replacing site colors, layouts, or interaction. Expand **Custom look for this site** to choose a finish and color independently of the defaults. Reset any custom appearance from the central access manager. In all-site mode, turn off the current site's switch to make an exception. Manage granted sites and exceptions centrally under **Customize → Settings → Aero Lens access**, or turn Lens off everywhere. Other already-open tabs may need a refresh. Lens does not replace a site's layout, and browser settings, extension store pages, PDFs and other privileged surfaces may be unavailable. For stronger native browser appearance, use a companion theme separately.

### Aero Companion

<img src="docs/companion.jpg" alt="Aero Companion with Evergreen scenery, ambience, tasks and notes" width="300" align="right">

Click the AeroTab toolbar icon and choose **Open companion**. The native sidebar stays beside your browsing area without injecting widgets into websites. Your selected artwork, audio, tasks and quick links follow you; notes are shared with the new-tab workspace. Save notes explicitly, and if another tab changes them while you are editing, the sidebar protects your unsaved draft instead of overwriting the other version. Collapse any sections you do not use. Chrome 116+ and compatible Edge versions support the sidebar; browser support may vary.

<br clear="all">

### Aero Reader

On an article or other text-heavy page, select **Read this page in Aero** in the toolbar popup. The Reader opens a separate, scenery-backed page with adjustable text size, serif/sans type, light/dark paper, reading progress and the shared ambience control. It extracts visible text and safe HTTP(S) links, preserves ordered lists and section navigation, and offers a wider reading layout. It does not copy original HTML, hidden content, interactive elements, images or tables. The original page stays open and accessible. Extracted text stays in temporary browser session storage, is removed when its Reader tab closes, and is never sent to a server. Some webpages do not provide a readable article.

## Your own scenery

Open **Worlds → Your artwork** to add JPEG, PNG, WebP or AVIF images. Choose a matching aesthetic before importing; you can keep up to 40 images or 50 MB of locally stored artwork. Images are optimized to a maximum of 2560 × 1600, with small gallery previews. Selecting a built-in world leaves your collection intact. Images remain on this browser profile and are not included in settings JSON exports; retain your original files.

Discover independent art via the gallery links, including the [KnightAnNi wallpaper collection](https://knightanni.itch.io/frutiger-aero-wallpapers). The gallery also links to [ThePixelman's 2014 Bubbles and Grass artwork](https://commons.wikimedia.org/wiki/File:Frutiger_Aero_Bubbles_And_Grass.jpg) (CC0). Nothing is downloaded automatically.

## Privacy and performance

Your settings, quick links, tasks, notes and journal are kept on your device. Weather is optional; if you choose a city, Open-Meteo receives your city search and selected coordinates. Search and quick links open their respective sites. Aero Lens is off by default. Pin the AeroTab toolbar icon to enable the effect on the current website or explicitly grant optional access to all websites. The Lens script does not inspect page content or transmit browsing data; it stores only chosen site origins and appearance preferences. Turn off all-site mode to remove broad access. Individual grants can be managed in the browser extension settings.

The decorative canvas is independent of navigation and stops rendering when hidden. Audio is opt-in. In the installed extension, bundled tracks and synthesized sounds run in a shared offscreen document so playback can continue when you leave or close the starting tab. Pause it from any new tab or the toolbar. Turn on **Match sound to my world** to select a complementary ambient track whenever you change scenery; it will not start paused or stopped audio. Imported audio remains local to its tab. Playback does not auto-start on browser restart.

Gallery thumbnails are low-resolution local copies of the existing art; larger originals also have efficient 2560-pixel display copies for typical screens. Original files remain available for high-resolution displays. To regenerate these on Windows, run `./generate-thumbnails.ps1` from the repository folder.

## Development

```sh
npm test
npm run preview
npm run themes
npm run icons
npm run package
# optional Windows browser smoke test (installed Microsoft Edge, Node 22+)
npm run test:browser
```

The optional browser smoke test creates a temporary Edge profile and extension copy, adding a loopback-only permission to a synthetic article fixture. It checks actual new-tab rendering, Lens injection, world synchronization, Reader extraction, audio persistence and the toolbar, multi-image gallery import, persistence and deletion across surfaces, and companion task/notes synchronization and conflict handling. It does not alter your browser or test the native sidebar chrome or native permission prompt. Set `AERO_QA_ORIGINAL=1` to exercise the original-only edition. Set `AERO_QA_SCREENSHOT_DIR` to capture local screenshots.

- `src/worlds.mjs`: scene catalog, procedural art, and atmospheric effects
- `src/aero.css`: visual system, layout and responsive design
- `src/wallpaper-library.mjs`, `src/wallpaper-gallery.mjs`: local artwork storage and personal gallery
- `src/companion.mjs`, `src/companion.css`: persistent browser companion
- `src/state.mjs`: preferences, safe navigation, storage and migration
- `src/audio.mjs`: soundscape engine and local playback
- `src/services.mjs`, `src/worker.mjs`: weather and optional site styling
- `browser-themes/`: optional native browser themes

## Artwork and music

The gallery prioritizes artwork from the existing collection and local user-imported images. The procedural scenes and browser textures are original code-rendered artwork. The provenance and redistribution permissions of the inherited wallpapers, music and icons still need individual verification; see [ASSET_CREDITS.md](ASSET_CREDITS.md). This preview is not a claim that those third-party assets are freely redistributable.

## Next steps

- Review the visual direction and refine scene collections with community feedback.
- Audit asset provenance and secure artist permission for a public distributable release.
- Verify native extension installation, companion themes, weather and website styling across Chromium browsers.
- Expand carefully tested site-specific skins and validate Reader extraction across a wider variety of websites.

Explore [design direction and community references](docs/DESIGN.md), including ideas for a separate desktop companion. Contributions, bug reports, and scene suggestions are welcome.
