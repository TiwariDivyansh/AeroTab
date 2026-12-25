# Design direction

AeroTab is a quiet, useful environment that brings back the optimistic warmth of late-2000s web and interface aesthetics. It should feel like opening a window into a world, rather than opening a dashboard.

## Community references

- [Frutiger Aero community on Instagram](https://www.instagram.com/frutigeraeroco/) — community visuals, aesthetic discussions and nostalgic edits.
- [Frutiger Aero community on YouTube](https://www.youtube.com/channel/UCEuc2WfnsIjl13-TTat92Nw) — community videos and creator spotlights.
- [Frutiger Aero community links](https://frutigeraero.org/links) — more social channels and daily artwork.
- [Frutiger Aero Archive](https://frutigeraeroarchive.org/wallpapers) — research and discovery, not a redistribution license.
- [BetterTab](https://github.com/rahul-codes-insta/better-tab) — a useful example of calm first-run design and user-controlled shortcuts; not a visual template for AeroTab.

Visual criteria: saturated but believable natural colors, dimensional glass with distinct reflections, soft atmospheric depth, humanist readable typography, simple controls and real breathing room. Prefer independent artists and appropriately licensed illustrations over generic stock or imitation. Use social posts as inspiration, not assets to copy or download. Document permission and attribution individually before bundling artwork.

## The next frontier: desktop, separately

A reversible Aero desktop experience could complement the browser extension. The goal is an original glass-and-nature environment on a modern, supported operating system, not a replica of a proprietary Windows interface.

| Stage | Scope | Boundary |
| --- | --- | --- |
| 1 | Standalone scenic desktop companion, optional clock, app shortcuts and sound | No admin access, no shell replacement |
| 2 | User-selected wallpaper and accent integration, with preview and undo | Standard supported OS settings only |
| 3 | Optional external mod integrations, reviewed per version | Never require disabling security, modifying protected system files or distributing modified OS images |

[Windhawk](https://github.com/ramensoftware/windhawk) is GPLv3-licensed and provides optional C++ mods that hook functionality in selected Windows programs. It is useful to study as an ecosystem, with its own compatibility and stability risks. [Reunion7](https://github.com/reunion-7-mod) is an OS-image transformation project, a different approach from a reversible companion. [Revert8Plus](https://github.com/teknixstuff/revert8plus) is a Windows transformation pack. Neither is a dependency or required installation.

A browser extension cannot restyle the Windows shell. Keep desktop work in a separate project and validate on a disposable VM before considering deeper optional integration. Never bypass antivirus or browser warnings.
