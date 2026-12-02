# Layout Vault

Layout Vault is a native feature of Brujoloco EQL Companion 0.2.38. It exports and restores local, checksummed ZIP archives without a cloud service.

## Build and run

```bash
npm run dist
DISPLAY=:0 "release/0.2.38/Brujoloco EQL Companion-0.2.38.AppImage" --no-sandbox
```

The stable package uses the normal Companion profile and GitHub update feed. `--no-sandbox` disables Chromium's OS sandbox on this machine; the application's IPC and navigation restrictions remain enabled.

## Export and import

- **Basic files** contains safe default layout, character, client, and referenced skin files.
- **Optional files** contains additional files, logs, and personal data. These remain unselected by default.
- **Screenshots** shows thumbnails, filenames, dimensions, and sizes for JPG/PNG files in the game's `Screenshots` folder. Screenshots remain unselected by default and may contain private chat or character names.
- Global and per-group selection controls preserve selections made in other groups.
- Import verifies archive paths, sizes, and SHA-256 checksums before showing what can be restored.
- Restore requires confirmation, closes no game process automatically, backs up replaced files, and writes a receipt. Close EverQuest Legends first.
- Thumbnail IPC accepts only validated screenshot paths inside the selected game root. It rejects other files, symlinks, and images over 64 MiB.

## Validation

- Unit suite: 4,336 passed, 0 failed, 38 skipped.
- Layout Vault Electron spec: 50 checks passed, including decoded thumbnails, independent selections, privacy warnings, path refusal, and real checksummed ZIP export/import in a disposable installation.
- What's New Electron spec: 33 checks passed.
- Packaged 0.2.38 visual checks found 49 items and 659 files in the real installation, including 15 screenshot thumbnails. No export or restore was triggered during this review.
- The earlier beta's real-game export/restore completed successfully with 11 basic items and 621 files; EQ loaded the UI without UI/XML errors. Second-PC import and visual inspection of every restored window remain unverified.

Known inherited debt remains: 30 lint errors in files unchanged by this release, two high-severity `tar` advisories through `onnxruntime-node`, mixed static/dynamic `src/main/windows.ts` imports, and unset `desktopName` build metadata.
