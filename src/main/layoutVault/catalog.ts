import type { VaultItem } from '../../shared/layoutVault';

export type CatalogEntry = Pick<VaultItem,
  'id' | 'path' | 'label' | 'description' | 'kind' | 'scope' |
  'defaultSelected' | 'sensitive' | 'directory'> & Partial<Pick<VaultItem, 'character' | 'server'>>;

function entry(value: Partial<CatalogEntry> & Pick<CatalogEntry, 'path' | 'label' | 'description' | 'kind'>): CatalogEntry {
  return {
    id: value.path,
    scope: 'Game installation',
    defaultSelected: true,
    sensitive: false,
    directory: false,
    ...value,
  };
}

const ROOT_FILES: Record<string, CatalogEntry> = {
  'eqclient.ini': entry({ path: 'eqclient.ini', label: 'Global client settings', kind: 'client', scope: 'All characters', description: 'Graphics, sound, chat colours, camera, and other client-wide preferences. Display values may need adjustment on a different monitor.' }),
  'eqlsClient.ini': entry({ path: 'eqlsClient.ini', label: 'Launcher preferences', kind: 'client', scope: 'All characters', description: 'Launcher chat, service links, and client update preferences.' }),
  'eqlsPlayerData.ini': entry({ path: 'eqlsPlayerData.ini', label: 'Launcher player preferences', kind: 'client', scope: 'Account', sensitive: true, description: 'Last server, launcher chat colours, and account identifiers. Account identifiers are hidden in previews.' }),
  'eqlsUIConfig.ini': entry({ path: 'eqlsUIConfig.ini', label: 'Launcher window settings', kind: 'client', scope: 'This computer', description: 'Launcher and server-selection window placement, colours, fading, and locking.' }),
  'LaunchPad-user.ini': entry({ path: 'LaunchPad-user.ini', label: 'LaunchPad user settings', kind: 'client', scope: 'Account', description: 'User-specific LaunchPad preferences, separate from installation metadata.' }),
  '_characters.ini': entry({ path: '_characters.ini', label: 'Character roster', kind: 'client', scope: 'Account', description: 'The client-side character and server list used by character selection.' }),
  'AccountNamedBits.txt': entry({ path: 'AccountNamedBits.txt', label: 'Account named options', kind: 'client', scope: 'Account', defaultSelected: false, description: 'Account-wide client option flags. Their exact meanings are defined by the game client.' }),
  'AutoChannels.txt': entry({ path: 'AutoChannels.txt', label: 'Automatic chat channels', kind: 'client', scope: 'Account', sensitive: true, description: 'Channels joined automatically by the client. Channel names may be private.' }),
};

const CHARACTER_PATTERN = /^(.+)_([^_]+)_(LO\d+)\.ini$/i;

function classifyRootFile(relative: string, name: string): CatalogEntry | null {
  if (relative.includes('/')) return null;
  const match = CHARACTER_PATTERN.exec(name);
  if (!match) return null;
  const [, rawCharacter, server] = match;
  const isLayout = rawCharacter.startsWith('UI_');
  const character = isLayout ? rawCharacter.slice(3) : rawCharacter;
  if (isLayout) {
    return entry({ path: relative, label: `${character} on ${server} - UI layout`, kind: 'layout', scope: 'Character', character, server, description: 'Window positions, sizes, visibility, colours, fading, and the selected UI skin for this character.' });
  }
  return entry({ path: relative, label: `${character} on ${server} - character settings`, kind: 'character', scope: 'Character', character, server, description: 'Hotbuttons, consent choices, combat behaviour, sound, blocked spells, and other per-character preferences.' });
}

function classifyLog(relative: string, name: string): CatalogEntry | null {
  const log = /^Logs\/eqlog_(.+)_(.+)\.txt$/i.exec(relative);
  if (log) {
    return entry({ path: relative, label: `${log[1]} on ${log[2]} - game log`, kind: 'logs', scope: 'Character', character: log[1], server: log[2], defaultSelected: false, sensitive: true, description: 'Gameplay history written by the client. Logs can contain private chat and are never selected by default.' });
  }
  if (/^Logs\/[^/]+\.(txt|log)$/i.test(relative) || relative === 'debug.log') {
    return entry({ path: relative, label: `${name} - text output`, kind: 'logs', scope: 'Game installation', defaultSelected: false, sensitive: true, description: 'Game output or diagnostic text. Useful for history or troubleshooting, not required to recreate a layout.' });
  }
  return null;
}

function classifyScreenshot(relative: string, name: string): CatalogEntry | null {
  if (!/^Screenshots\/.+\.(jpe?g|png)$/i.test(relative)) return null;
  return entry({
    path: relative,
    label: name,
    kind: 'screenshot',
    scope: 'Game screenshots',
    defaultSelected: false,
    sensitive: true,
    description: 'A saved game screenshot. It may show character names, chat, or other private activity; select it only when you want it in the ZIP.',
  });
}

function classifyGenerated(relative: string, name: string): CatalogEntry | null {
  if (/^userdata\/[^/]+\.txt$/i.test(relative)) {
    return entry({ path: relative, label: name, kind: 'social', scope: 'Account or character', defaultSelected: false, sensitive: true, description: 'Client-side social or generated text data, such as an address book, ignore list, or guild notes. Review before sharing.' });
  }
  if (/^AudioTriggers\/.+\.txt$/i.test(relative) && !relative.endsWith(':crc')) {
    return entry({ path: relative, label: `Audio trigger rules - ${name}`, kind: 'audio', scope: 'Client audio', description: 'Text-to-sound trigger definitions. Matching custom sound files can be selected separately.' });
  }
  if (/^AudioTriggers\/.+\.(wav|mp3|ogg)$/i.test(relative)) {
    return entry({ path: relative, label: `Audio trigger sound - ${name}`, kind: 'audio', scope: 'Client audio', defaultSelected: false, description: 'Sound used by audio triggers. Stock sounds do not need to be moved between identical installations.' });
  }
  return null;
}

export function classifyFile(relative: string): CatalogEntry | null {
  const rootMatch = ROOT_FILES[relative];
  if (rootMatch) return rootMatch;
  const name = relative.split('/').at(-1) ?? relative;
  return classifyScreenshot(relative, name) ?? classifyRootFile(relative, name) ?? classifyLog(relative, name) ?? classifyGenerated(relative, name);
}

export function skinItem(skin: string, files: number): CatalogEntry {
  return entry({
    id: `skin:${skin}`,
    path: `uifiles/${skin}`,
    label: skin,
    kind: 'skin',
    scope: 'Referenced UI skin',
    directory: true,
    description: `Visual XML, textures, cursors, and skin settings referenced by an exported layout. ${files} files are bundled so the layout does not depend on artwork already being installed.`,
  });
}
