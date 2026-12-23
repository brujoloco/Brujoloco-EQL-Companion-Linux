# 🐉 Brujoloco EQL Companion — Linux Edition 🐧

A native Linux 📦 **AppImage** companion for **EverQuest Legends**. It reads the log file the game
already writes and turns it into live views: a DPS meter ⚔️, floating overlays, Plane of Sky quest
tracking 🌤️, loot and item knowledge, XP/AA progress, raid-target history, buff timers ⏳, and
sound alerts.



**The live companion only reads your log.** 🛡️ Nothing is injected into EverQuest, no memory is
read, and nothing is automated. Layout Vault is the explicit exception: it reads the files you
choose to export and writes only after a confirmed restore, with a backup first.


## ✨ What's new in this fork

I added a **runtime theme palette** to the app — pick from **36 palettes** right inside the app
and watch the whole UI recolour live, no restart. There's a high-contrast set for legibility over
the game, and an adaptive light/dark mode that flips so every submenu stays readable. The
floating overlay windows (your meters, the event log, the buff bars, all twelve of them) follow
the main theme now, so a colour swap recolours them too. Every theme is checked against WCAG-AA
contrast so the text stays legible at any palette you pick. 🎨


### 0.2.39 — Rulers of Kunark

- Spells read correctly again. The December client patch widened `spells_us.txt` and every spell was being parsed with no effects at all, so damage, heals and debuff numbers went missing. All 48,300 spells are back, slots and all. 🪄
- Rulers of Kunark is live in here: Cabilis is one zone, Firiona Vie is Tomar's Terrorfields, Veksar is on the map, the era is Kunark and spell ranks go to +11.
- The 51 to 60 disciplines show up with their class and level, read from your own spell file rather than waiting on the wiki. ⚔️
- The Combat tab no longer spins on "Reading log…" forever. When the engine stalls or dies it now says so, and offers a bug report with the details already filled in.

### 0.2.38 — Layout Vault

- Layout Vault is ready for prime time - pack your layouts, character settings and UI skins into one local ZIP, then bring them back with verified files and a backup before anything changes. 🧙
- Basic and Optional tabs keep everyday files apart from logs and personal data. Optional items stay unselected until you explicitly choose them - your business stays your business. 💚
- Screenshots now have their own tab with thumbnails, so you can see your captured moments and choose which ones ride along in the export. 📸
- Import and export have their own workspaces, with clear file contents, sizes and destinations before you commit. No cloud, no funny business, just your layout in a ZIP. ✨

**[Download the current 0.2.39 release](https://github.com/brujoloco/Brujoloco-EQL-Companion-Linux/releases/tag/v0.2.39).** The previous working release, [0.2.38](https://github.com/brujoloco/Brujoloco-EQL-Companion-Linux/releases/tag/v0.2.38), remains available.

The full list of what was added and changed also lives **inside the app** — open **Preferences →
What's new** and browse the release entries for the whole story. 📜


## 🔧 Origin

This is a **private fork** of [EQ Zera](https://github.com/Zeratfule/EQ-Zera), which is itself a
fork of [everquest-companion](https://github.com/jmoyers/everquest-companion) ("EQ Legends
Companion") by Josh Moyers. I reworked it for my own Linux box — a native AppImage instead of a
Windows installer — and added a few things on top. 🐧→📦


## 📜 License

The upstream code (EverQuest Companion by Josh Moyers, and the EQ Zera additions by Jack Thomas)
is licensed under the **Functional Source License 1.1, MIT future license (FSL-1.1-MIT)** — see
[`LICENSE`](LICENSE).

The Brujoloco Linux Edition additions (the AppImage packaging, the runtime theme system with
adaptive light/dark mode, the in-app rebrand, the disabled update/feedback surfaces, and the
About-this-build section) are released under the **MIT License**, © 2026 Brujoloco. See
[`NOTICE`](NOTICE) for the full grant and the third-party and bundled-asset attributions. This
build is declared **final** as a delivered product for Linux; everyone is free to use, copy,
modify, fork, and redistribute it under those terms.

## 📸 Screenshots

<p align="center">
<img src="screenshots/app-05.png" alt="Brujoloco EQL Companion">
</p>

<p align="center">
<img src="screenshots/app-02.png" alt="Brujoloco EQL Companion">
</p>

<p align="center">
<img src="screenshots/app-03.png" alt="Brujoloco EQL Companion">
</p>

<p align="center">
<img src="screenshots/app-07.png" alt="Brujoloco EQL Companion">
</p>

<p align="center">
<img src="screenshots/app-06.png" alt="Brujoloco EQL Companion">
</p>

<p align="center">
<img src="screenshots/app-01.png" alt="Brujoloco EQL Companion">
</p>

<p align="center">
<img src="screenshots/app-04.png" alt="Brujoloco EQL Companion">
</p>
