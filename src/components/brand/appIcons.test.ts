import { describe, expect, it } from 'vitest';

import { INTERFACE_STYLES } from '../../domain/shell';
import { THEME_PRESETS } from '../../domain/theme';
import { appIconSvg, needsCrest, type IconPalette } from './appIcons';

const palette: IconPalette = {
  background: '#010203',
  surface: '#040506',
  border: '#070809',
  text: '#0a0b0c',
  accent: '#0d0e0f',
  danger: '#101112',
};

describe('the app icons', () => {
  it('draws one for every interface, each different', () => {
    const drawn = INTERFACE_STYLES.map((style) => appIconSvg(style, palette));
    for (const svg of drawn) expect(svg).toMatch(/^<svg [^>]*viewBox="0 0 256 256"/);
    expect(new Set(drawn).size).toBe(INTERFACE_STYLES.length);
  });

  // §9: every colour in an icon is one it was handed. A literal slipped into a mark would leave
  // that part the same colour whatever the theme.
  it('uses no colour but the ones it is given', () => {
    const allowed = new Set(Object.values(palette));
    for (const style of INTERFACE_STYLES) {
      const colours = appIconSvg(style, palette).match(/#[0-9a-f]{3,8}\b/gi) ?? [];
      for (const colour of colours) expect(allowed.has(colour), `${style}: ${colour}`).toBe(true);
      expect(appIconSvg(style, palette), style).not.toMatch(/\b(?:black|white|rgb\()/i);
    }
  });

  it('paints the mark in the palette, so a theme change repaints it', () => {
    expect(appIconSvg('jujutsu', palette)).toContain(`fill="${palette.danger}"`);
    expect(appIconSvg('curses', palette)).toContain(`fill="${palette.accent}"`);
    expect(appIconSvg('deltaforce', palette)).toContain(`color="${palette.accent}"`);
  });

  // The only strings spliced into the markup are colours; anything else is refused outright.
  it('refuses anything that is not a hex colour', () => {
    expect(() => appIconSvg('neutral', { ...palette, accent: 'red"/><script>' })).toThrow(/accent/);
    expect(() => appIconSvg('neutral', { ...palette, text: '' })).toThrow(/text/);
  });

  it('draws with every theme preset', () => {
    for (const preset of THEME_PRESETS) {
      for (const style of INTERFACE_STYLES) expect(() => appIconSvg(style, preset.seed)).not.toThrow();
    }
  });

  it('leaves only UN-PACT for the crest to be laid over', () => {
    expect(INTERFACE_STYLES.filter(needsCrest)).toEqual(['un-pact']);
  });
});
