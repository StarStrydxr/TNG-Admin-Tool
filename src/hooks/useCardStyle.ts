/**
 * Which style a card is drawn in — its kind's own, or a card template — and where edits to it go.
 *
 * Split out of `useCard` when templates landed (29 Nov 2026). The rule it carries: **an edit goes
 * to whatever is drawing the card.** With a template in force, changing the frame or the entrance
 * under a UN-PACT card changes the UN-PACT template, for every UN-PACT card, which is what
 * "customise the template" means; with none, it changes the kind's style as it always did. The
 * panel says which, above the controls, so nobody edits a template thinking it is one card.
 *
 * The briefing film's settings always belong to the kind: a template is a look, not a film.
 */

import { useCallback, useMemo } from 'react';

import type { BriefingSettings } from '../domain/briefing';
import type { CardDecor } from '../domain/card-decor';
import type { CardMotion } from '../domain/card-motion';
import { templateKeys, type CardSubject } from '../domain/card-render';
import type { CardKind, CardStyle } from '../domain/card-style';
import {
  resolveTemplate,
  templateStyle,
  type CardTemplate,
  type ResolvedTemplate,
} from '../domain/card-template';
import type { SheetSettings } from '../domain/sheet-style';
import { useSettings } from './useSettings';

export interface CardStyleState {
  readonly style: CardStyle;
  /** The template drawing this card and how it was chosen, or null for the kind's own style. */
  readonly template: ResolvedTemplate | null;
  /** What the panel's picker offers: every enabled template, and the one in force if it is not. */
  readonly templates: readonly CardTemplate[];
  /** Automatic matching is on in Settings. */
  readonly automatic: boolean;
  readonly setDecor: (patch: Partial<CardDecor>) => void;
  readonly setMotion: (patch: Partial<CardMotion>) => void;
  readonly setSheet: (patch: Partial<SheetSettings>) => void;
  readonly setBriefing: (patch: Partial<BriefingSettings>) => void;
}

export function useCardStyle(kind: CardKind, subject: CardSubject, choice: string): CardStyleState {
  const { settings, setCardStyle, saveCardTemplate } = useSettings();
  const kindStyle = settings.cardStyles[kind];
  const { cardTemplates, cardTemplatesAuto } = settings;

  const keys = useMemo(() => templateKeys(subject), [subject]);
  const template = useMemo(
    () => resolveTemplate(cardTemplates, choice, keys, cardTemplatesAuto),
    [cardTemplates, choice, keys, cardTemplatesAuto],
  );
  const style = useMemo(
    () => (template ? templateStyle(template.template, kindStyle) : kindStyle),
    [template, kindStyle],
  );

  const edit = useCallback(
    (patch: Partial<Pick<CardStyle, 'decor' | 'motion' | 'sheet'>>) => {
      if (template) saveCardTemplate({ ...template.template, ...patch });
      else setCardStyle(kind, patch);
    },
    [template, saveCardTemplate, setCardStyle, kind],
  );

  const templates = useMemo(
    () => cardTemplates.filter((item) => item.enabled || item.id === template?.template.id),
    [cardTemplates, template],
  );

  return {
    style,
    template,
    templates,
    automatic: cardTemplatesAuto,
    setDecor: useCallback((patch) => edit({ decor: { ...style.decor, ...patch } }), [edit, style.decor]),
    setMotion: useCallback((patch) => edit({ motion: { ...style.motion, ...patch } }), [edit, style.motion]),
    setSheet: useCallback((patch) => edit({ sheet: { ...style.sheet, ...patch } }), [edit, style.sheet]),
    setBriefing: useCallback(
      (patch) => setCardStyle(kind, { briefing: { ...kindStyle.briefing, ...patch } }),
      [setCardStyle, kind, kindStyle.briefing],
    ),
  };
}
