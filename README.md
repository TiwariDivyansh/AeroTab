# AeroTab — a brighter web

Bring back the optimistic, glossy, nature-meets-technology look of the late 2000s. AeroTab is a lightweight, local-first Frutiger Aero experience for Chromium browsers.

**This is the v2 design preview**, not a Chrome Web Store release.

## What is different in v2?

- An artwork-first new tab: curated classic Aero imagery, glass controls, a crystal analog or digital clock, and search. Fresh installations contain no preinstalled shortcuts.
- Three layout presets (Essentials, Aero Desktop and Scenery), individual display controls, adjustable clock size, content alignment, and background tint.
- Add, edit, reorder, hide or remove quick links. Presets do not delete your personal data.
- Explore 11 scenes from the original wallpaper collection and six original, hand-coded living worlds. Filter by aesthetic and choose image fit and alignment; each aesthetic changes the color of the glass materials too.
- Subtle bubbles, light, and interactive water ripples; turn motion down or off and hide the interface in scenic mode.
- Five locally synthesized ambient soundscapes, the original collection of music, and the option to play your own audio file.
- A focus workspace with tasks, notes and journal, plus optional city weather and customizable search.
- Two standalone browser appearance themes: Crystal Glass and Midnight Aurora.
- Optional light styling for Google and YouTube, only after you grant access.

No account, analytics, build framework, or runtime dependencies. Existing settings are migrated where possible.

## Try it

### Install the extension (Chrome or compatible Chromium browser)

1. Download this repository as a ZIP and extract it, or clone it locally.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable Developer mode, click **Load unpacked**, and select the AeroTab repository folder.
4. Open a new tab. Choose a world, sound, or your settings from the bottom dock.

To use the browser's own new tab again, disable AeroTab in Extensions.

### Preview without installing

With Node.js 20 or newer, from the repository folder:

```sh
npm run preview
```

Open the generated `preview.html` in your browser. Alternatively run `npm run dev` and open the displayed local URL. The standalone preview does not support extension permissions or the toolbar popup.

### Match the browser frame

The companion themes are separate packages, not required by the extension. Load either `browser-themes/crystal` or `browser-themes/aurora` via **Load unpacked**. Chromium controls which native browser surfaces can be themed. Restore your previous or default browser appearance from the browser settings.

## Privacy and performance

Your settings, quick links, tasks, notes and journal are kept on your device. Weather is optional; if you choose a city, Open-Meteo receives your city search and selected coordinates. Search and quick links open their respective sites. Google and YouTube styling is opt-in, and the extension does not request access to all websites.

The decorative canvas is independent of navigation and stops rendering when hidden. Audio is opt-in and plays while its new-tab page remains open. The user-provided audio file is not uploaded and must be selected again in a new tab.

Gallery thumbnails are low-resolution local copies of the existing art; larger originals also have efficient 2560-pixel display copies for typical screens. Original files remain available for high-resolution displays. To regenerate these on Windows, run `./generate-thumbnails.ps1` from the repository folder.

## Development

```sh
npm test
npm run preview
npm run themes
```

- `src/worlds.mjs`: scene catalog, procedural art, and atmospheric effects
- `src/aero.css`: visual system, layout and responsive design
- `src/state.mjs`: preferences, safe navigation, storage and migration
- `src/audio.mjs`: soundscape engine and local playback
- `src/services.mjs`, `src/worker.mjs`: weather and optional site styling
- `browser-themes/`: optional native browser themes

## Artwork and music

The v2 gallery deliberately prioritizes the original repository's existing artwork over newly generated AI imagery. The procedural scenes and browser textures are original code-rendered artwork. The provenance and redistribution permissions of the inherited wallpapers, music and icons still need individual verification; see [ASSET_CREDITS.md](ASSET_CREDITS.md). This preview is not a claim that those third-party assets are freely redistributable.

## Next steps

- Review the visual direction and refine scene collections with community feedback.
- Audit asset provenance and secure artist permission for a public distributable release.
- Verify native extension installation, companion themes, weather and website styling across Chromium browsers.
- Improve persistent ambience across browsing sessions and evaluate a broader, permission-conscious site styling system.

Contributions, bug reports, and scene suggestions are welcome.
