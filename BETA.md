# Brujoloco EQL Companion Layout Beta

Local-only integration of EQL Layout Vault as a native Companion tab. This checkout and its AppImage are separate from the stable Companion.

## Run

Build with `npm run dist`. The AppImage is written to `release/0.2.37-beta.3/`.

On this machine, launch it with:

```bash
DISPLAY=:0 "release/0.2.37-beta.3/Brujoloco EQL Companion Layout Beta-0.2.37-beta.3.AppImage" --no-sandbox
```

The beta uses `~/.config/everquest-companion-layout-beta`, has app ID `com.brujoloco.eql.layoutbeta`, and has no update feed. It does not replace or update the stable Companion.

## Layout Vault

- Scan or choose an EverQuest Legends installation.
- Nested **Export layout** and **Import layout** workspaces separate the two flows.
- **Import ZIP** stays on the left and **Export selected** on the right, regardless of the active workspace.
- Export shows the suggested archive name, selected contents and, after export, the confirmed archive name and destination.
- Import shows an empty state before selection, then the verified archive name, creation date, contents and restore destination.
- Export and import file lists split into **Basic files** and **Optional files**. Optional includes personal data and logs, even when the catalog otherwise marks an item exportable.
- Every item has a short right-hand description explaining its purpose; descriptions move below the item on narrow screens.
- Each file group has its own **Select all basic/optional** and **Clear basic/optional** control without changing the other group's selection.
- Safe items start selected. Sensitive items, personal data and logs require explicit selection.
- The global **Select all** still selects every item across both groups and becomes **Clear all**.
- Export opens a save dialog. Restore requires native confirmation and creates a verified backup before replacing files.

## Validation

- TypeScript node and web checks pass.
- 4,335 unit tests pass, 38 skipped, 0 failures.
- The dedicated Electron E2E passes 41 checks covering navigation, nested workspaces, basic/optional groups, group-scoped selection, descriptions and their alignment, privacy defaults, archive filenames and destinations, global Select all/Clear all, selection persistence, and real ZIP import/export inside a staged installation.
- Layout vault round-trip, malicious path rejection, checksums, backups, symlink refusal and atomic restore tests pass.
- Changed-file ESLint checks pass. The inherited full-tree lint still reports 23 errors in files untouched by this beta.
- Production audit retains two high-severity `tar` advisories through `onnxruntime-node`. No compatible installed-tree fix was available; no breaking downgrade was applied.

Packaged visual checks cover Export Basic files, Export Optional files, empty Import and a loaded dummy archive. The current installation showed 11 basic items selected and 23 optional items unselected during a read-only scan. The dummy archive was cleared without restoring it. No real-game export, real-game restore or second-PC import has been performed.
