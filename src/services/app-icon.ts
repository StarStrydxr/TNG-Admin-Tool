/**
 * The window's icon, repainted to match the interface and the theme.
 *
 * The taskbar and the title bar take the running window's icon, so this is what changes when
 * the interface does. ⚠️ The icon of the **installed .exe** (desktop shortcut, Start menu, a
 * pinned taskbar button while the app is shut) is baked in at build time and cannot change at
 * run time; the files for that are in `src-tauri/icons/interfaces/`, one set per interface.
 *
 * The SVG is turned into pixels here, in the webview, and handed to Rust as raw RGBA — so the
 * Rust side needs no image decoder and no extra Tauri feature. A `data:` URL, because the CSP
 * allows `img-src data:` and not `blob:`.
 */

import { appIconSvg, needsCrest, type IconPalette } from '../components/brand/appIcons';
import type { InterfaceStyle } from '../domain/shell';
import { buildThemeTokens, type ThemeSeed } from '../domain/theme';
import { unPactCrest } from './briefing/emblems';
import { makeCanvas } from './briefing/kit';
import { call, isTauriAvailable } from './transport';

/** Big enough for a 200% taskbar; small enough that the RGBA crosses the bridge in a blink. */
export const WINDOW_ICON_SIZE = 128;

/**
 * The palette as the app is wearing it: the theme's tokens, high contrast included, so the
 * icon is what the window looks like rather than what the seed says.
 */
export function iconPalette(seed: ThemeSeed, highContrast: boolean): IconPalette {
  const tokens = buildThemeTokens(seed, highContrast);
  return {
    background: tokens['--color-void-950'] ?? seed.background,
    surface: tokens['--color-void-850'] ?? seed.surface,
    border: tokens['--color-void-600'] ?? seed.border,
    text: tokens['--color-ash-100'] ?? seed.text,
    accent: tokens['--color-cursed-500'] ?? seed.accent,
    danger: tokens['--color-blood-500'] ?? seed.danger,
  };
}

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The icon could not be drawn.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** The icon for `style`, `size` pixels square, on a canvas. */
export async function paintAppIcon(
  style: InterfaceStyle,
  palette: IconPalette,
  size: number,
): Promise<HTMLCanvasElement> {
  const { canvas, context } = makeCanvas(size, size);
  context.drawImage(await loadSvg(appIconSvg(style, palette)), 0, 0, size, size);
  if (needsCrest(style)) {
    const crestSize = Math.round(size * 0.6);
    const crest = await unPactCrest(palette.accent, crestSize);
    if (crest) context.drawImage(crest, (size - crestSize) / 2, (size - crestSize) / 2);
  }
  return canvas;
}

/**
 * Set the running window's icon. Quietly does nothing outside Tauri, and never throws: an icon
 * that will not change is not worth an error on screen (§9 — the extra never blocks).
 */
export async function setWindowIcon(style: InterfaceStyle, palette: IconPalette): Promise<void> {
  if (!isTauriAvailable()) return;
  try {
    const canvas = await paintAppIcon(style, palette, WINDOW_ICON_SIZE);
    const context = canvas.getContext('2d');
    if (!context) return;
    const { data } = context.getImageData(0, 0, WINDOW_ICON_SIZE, WINDOW_ICON_SIZE);
    await call<void>('window_set_icon', {
      rgba: Array.from(data),
      width: WINDOW_ICON_SIZE,
      height: WINDOW_ICON_SIZE,
    });
  } catch (error) {
    console.warn('[app icon] not changed', error);
  }
}
