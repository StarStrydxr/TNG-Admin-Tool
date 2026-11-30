import { useMemo } from 'react';

import { approximateMeasurer, defaultCardOptions } from '../../domain/card';
import { renderCard } from '../../domain/card-render';
import { cardFontStacks, cardTokens, defaultCardStyle } from '../../domain/card-style';
import { templateStyle, type CardTemplate } from '../../domain/card-template';
import { createCharacter } from '../../domain/character';
import { useSettings } from '../../hooks/useSettings';
import { canvasMeasurer } from '../../services/cards';

interface TemplatePreviewProps {
  readonly template: CardTemplate;
}

/**
 * A sample character card drawn in a template, beside its editor — so a palette or a frame can
 * be judged before a real posting goes out in it. The sample carries the template's own first
 * faction and clan, and no picture, so the grade device shows the accent at its largest.
 *
 * Inline markup, like the card panel's preview: the same SVG an export writes.
 */
export function TemplatePreview({ template }: TemplatePreviewProps) {
  const { settings } = useSettings();

  const svg = useMemo(() => {
    const style = templateStyle(template, defaultCardStyle());
    const fonts = cardFontStacks(style.fonts);
    const subject = {
      ...createCharacter({ id: 'preview', kind: 'pc', now: '', grade: 'grade-1', name: 'Sample Sorcerer' }),
      nicknames: template.name,
      faction: template.factions[0] ?? '',
      clan: template.clans[0] ?? '',
      affiliation: template.factions[0] ?? template.clans[0] ?? '',
      cursedRating: '120',
    };
    return renderCard({
      subject,
      options: defaultCardOptions('character'),
      tokens: cardTokens(style, settings.theme.seed, settings.appearance.highContrast),
      measure: typeof document === 'undefined' ? approximateMeasurer() : canvasMeasurer(fonts),
      portrait: '',
      fonts,
      fontFaceCss: '',
      decor: style.decor,
    });
  }, [template, settings.theme.seed, settings.appearance.highContrast]);

  return (
    <div
      className="w-[180px] shrink-0 overflow-hidden rounded border border-void-800"
      aria-label={`Sample card in the ${template.name} template`}
      role="img"
      // Built in `domain/card-*.ts` from escaped values; no user markup reaches it.
      dangerouslySetInnerHTML={{
        __html: svg.replace(/^<svg /, '<svg style="display:block;width:100%;height:auto" '),
      }}
    />
  );
}
