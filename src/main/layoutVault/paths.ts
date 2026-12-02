import { lstat, readdir } from 'node:fs/promises';
import path from 'node:path';

export function assertSafeRelative(value: string): string {
  if (!value || value.length > 500 || value.includes('\0') || value.includes('\\')) {
    throw new Error(`Unsafe archive path: ${value}`);
  }
  if (path.posix.isAbsolute(value) || /^[a-z]:\//i.test(value)) {
    throw new Error(`Absolute archive path is not allowed: ${value}`);
  }
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe archive path: ${value}`);
  }
  return value;
}

export function resolveInside(root: string, relative: string): string {
  assertSafeRelative(relative);
  const base = path.resolve(root);
  const destination = path.resolve(base, ...relative.split('/'));
  if (destination !== base && !destination.startsWith(`${base}${path.sep}`)) {
    throw new Error(`Path escapes the game folder: ${relative}`);
  }
  return destination;
}

export async function isGameRoot(root: string): Promise<boolean> {
  try {
    const [client, launcher, skins] = await Promise.all([
      lstat(path.join(root, 'eqclient.ini')).then((s) => s.isFile()).catch(() => false),
      lstat(path.join(root, 'eqlsClient.ini')).then((s) => s.isFile()).catch(() => false),
      lstat(path.join(root, 'uifiles')).then((s) => s.isDirectory()).catch(() => false),
    ]);
    return (client || launcher) && skins;
  } catch {
    return false;
  }
}

export async function listFiles(root: string, folder = ''): Promise<string[]> {
  if (!folder) {
    const entries = await readdir(root, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile() && !entry.isSymbolicLink()).map((entry) => entry.name).sort();
  }
  await assertNoSymlinkParents(root, folder);
  const output: string[] = [];
  async function visit(relativeFolder: string): Promise<void> {
    const absolute = resolveInside(root, relativeFolder);
    const entries = await readdir(absolute, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const relative = relativeFolder ? `${relativeFolder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await visit(relative);
      else if (entry.isFile()) {
        output.push(relative);
        if (output.length > 5000) throw new Error(`Too many files below ${folder || root}`);
      }
    }
  }
  await visit(folder);
  return output.sort();
}

export async function assertNoSymlinkParents(root: string, relative: string): Promise<void> {
  const parts = assertSafeRelative(relative).split('/');
  for (let index = 0; index < parts.length; index += 1) {
    const candidate = path.join(root, ...parts.slice(0, index + 1));
    try {
      const stat = await lstat(candidate);
      if (stat.isSymbolicLink()) throw new Error(`Refusing symlink destination: ${relative}`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      break;
    }
  }
}
