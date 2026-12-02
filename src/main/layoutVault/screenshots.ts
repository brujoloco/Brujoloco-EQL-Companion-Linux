import { lstat } from 'node:fs/promises'
import path from 'node:path'
import { nativeImage } from 'electron'
import type { ScreenshotPreview } from '../../shared/layoutVault'
import { assertNoSymlinkParents, isGameRoot, resolveInside } from './paths'

const MAX_SCREENSHOT_BYTES = 64 * 1024 * 1024
const MAX_PREVIEW_WIDTH = 640
const MAX_PREVIEW_HEIGHT = 480

function validRequest(root: string, relative: string): boolean {
  return root.length > 0 && root.length <= 4096 && /^Screenshots\/.+\.(jpe?g|png)$/i.test(relative)
}

async function screenshotFile(root: string, relative: string) {
  await assertNoSymlinkParents(root, relative)
  const absolute = resolveInside(root, relative)
  const info = await lstat(absolute)
  if (!info.isFile() || info.isSymbolicLink() || info.size === 0 || info.size > MAX_SCREENSHOT_BYTES) {
    throw new Error('The screenshot is missing, unsafe, or too large to preview.')
  }
  return { absolute, info }
}

export async function screenshotPreview(rootInput: string, relative: string): Promise<ScreenshotPreview> {
  if (!validRequest(rootInput, relative)) throw new Error('Invalid screenshot request.')
  const root = path.resolve(rootInput)
  if (!await isGameRoot(root)) throw new Error('Choose an EverQuest Legends folder first.')
  const { absolute, info } = await screenshotFile(root, relative)
  const image = nativeImage.createFromPath(absolute)
  if (image.isEmpty()) throw new Error('The screenshot could not be decoded.')
  const { width, height } = image.getSize()
  const scale = Math.min(1, MAX_PREVIEW_WIDTH / width, MAX_PREVIEW_HEIGHT / height)
  const preview = scale < 1
    ? image.resize({
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      quality: 'good'
    })
    : image
  const isPng = /\.png$/i.test(relative)
  const encoded = isPng ? preview.toPNG() : preview.toJPEG(82)
  return {
    dataUrl: `data:image/${isPng ? 'png' : 'jpeg'};base64,${encoded.toString('base64')}`,
    width,
    height,
    bytes: info.size
  }
}
