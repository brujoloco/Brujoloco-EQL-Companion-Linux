import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function makeInstall(root) {
  await mkdir(path.join(root, 'uifiles/default'), { recursive: true });
  await mkdir(path.join(root, 'uifiles/TestSkin'), { recursive: true });
  await mkdir(path.join(root, 'Logs'), { recursive: true });
  await writeFile(path.join(root, 'eqclient.ini'), '[VideoMode]\nWidth=2560\nHeight=1080\n');
  await writeFile(path.join(root, 'eqlsPlayerData.ini'), '[PLAYER]\nUsername=private-account\n[UI]\nFontSize=3\n');
  await writeFile(path.join(root, 'UI_Test_qeynos_LO1.ini'), '[Main]\nUISkin=TestSkin\n[MainChat]\nXPos=10%\nWidth=575\n');
  await writeFile(path.join(root, 'Test_qeynos_LO1.ini'), '[Defaults]\nMusic=10\n[HotButtons]\nPage1Button1=B0\n');
  await writeFile(path.join(root, 'uifiles/TestSkin/test.xml'), '<XML>test</XML>');
  await writeFile(path.join(root, 'uifiles/TestSkin/texture.tga'), Buffer.from([1, 2, 3, 4]));
  await writeFile(path.join(root, 'Logs/eqlog_Test_qeynos.txt'), 'private chat\n');
  return root;
}
