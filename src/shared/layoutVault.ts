export type VaultKind =
  | 'layout'
  | 'character'
  | 'client'
  | 'skin'
  | 'audio'
  | 'social'
  | 'screenshot'
  | 'logs';

export interface IniEntry {
  key: string;
  value: string;
  redacted?: boolean;
}

export interface IniSection {
  name: string;
  entries: IniEntry[];
}

export interface VaultFile {
  path: string;
  size: number;
  sha256: string;
}

export interface VaultItem {
  id: string;
  path: string;
  label: string;
  description: string;
  kind: VaultKind;
  scope: string;
  character?: string;
  server?: string;
  defaultSelected: boolean;
  sensitive: boolean;
  directory: boolean;
  size: number;
  files: VaultFile[];
  settings: IniSection[];
}

export interface ScanResult {
  root: string;
  scannedAt: string;
  items: VaultItem[];
  characters: string[];
  skins: string[];
}

export interface ScreenshotPreview {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
}

export interface VaultManifest {
  format: 'eql-layout-vault';
  version: 1;
  createdAt: string;
  application: string;
  items: VaultItem[];
}

export interface ExportResult {
  path: string;
  itemCount: number;
  fileCount: number;
  bytes: number;
}

export interface ArchivePreview {
  archiveId: string;
  archiveName: string;
  createdAt: string;
  items: VaultItem[];
}

export interface RestoreResult {
  restoredItems: number;
  restoredFiles: number;
  backupDir: string;
  addedFiles: number;
}
