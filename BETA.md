# Brujoloco EQL Companion Layout Beta

Local-only integration of EQL Layout Vault as a native Companion tab. This checkout and its AppImage are separate from the stable Companion.

## Run

Build with `npm run dist`. The AppImage is written to `release/0.2.37-beta.1/`.

On this machine, launch it with:

```bash
DISPLAY=:0 "release/0.2.37-beta.1/Brujoloco EQL Companion Layout Beta-0.2.37-beta.1.AppImage" --no-sandbox
```

The beta uses `~/.config/everquest-companion-layout-beta`, has app ID `com.brujoloco.eql.layoutbeta`, and has no update feed. It does not replace or update the stable Companion.

## Layout Vault

- Scan or choose an EverQuest Legends installation.
- Safe items start selected. Sensitive items, personal data and logs require explicit selection.
- **Select all** selects every item and becomes **Clear all**.
- **Export selected** opens a save dialog. Nothing is exported before that action.
- **Import ZIP** previews a vault. Restore requires native confirmation and creates a verified backup before replacing files.

## Validation

- TypeScript node and web checks pass.
- 4,333 unit tests pass, 40 skipped, 0 failures.
- The dedicated Electron E2E passes navigation, scanning, privacy defaults, Select all/Clear all and selection persistence.
- Layout vault round-trip, malicious path rejection, checksums, backups, symlink refusal and atomic restore tests pass.
- Changed-file ESLint checks pass. The inherited full-tree lint still reports 23 errors in files untouched by this beta.
- Production audit retains two high-severity `tar` advisories through `onnxruntime-node`. No compatible installed-tree fix was available; no breaking downgrade was applied.

No real-game restore or second-PC import has been performed.
