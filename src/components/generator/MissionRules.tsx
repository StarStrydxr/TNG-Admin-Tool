import {
  CR_STEPS,
  MISSION_RULE_KEYS,
  MISSION_RULE_LABELS,
  MISSION_RULE_NOTES,
  type CrStep,
  type MissionRuleKey,
} from '../../domain/mission-rules';
import { useSettings } from '../../hooks/useSettings';
import { SectionCard } from '../SectionCard';

/**
 * The soft rules, under the mission generator (`domain/mission-rules.ts`).
 *
 * Each is a checkbox, kept in `config.json`, and each takes effect on the **next roll** — a
 * rule switched on does not reach into a posting already on screen and throw away fields that
 * were locked or edited. The panel says so, once, rather than leaving it to be discovered.
 */
export function MissionRules() {
  const { settings, setMissionRules } = useSettings();
  const rules = settings.missionRules;

  const toggle = (key: MissionRuleKey, on: boolean) => setMissionRules({ [key]: on });

  return (
    <SectionCard
      title="Mission rules"
      description="Soft rules for what a roll produces. Changes apply from the next roll; canon and saved missions are untouched."
    >
      <ul className="grid gap-x-8 gap-y-1 md:grid-cols-2">
        {MISSION_RULE_KEYS.map((key) => (
          <li key={key}>
            <label className="flex cursor-pointer items-start gap-2.5 py-1.5">
              <input
                type="checkbox"
                className="mt-1 h-3.5 w-3.5 shrink-0 accent-cursed-500"
                checked={rules[key]}
                onChange={(event) => toggle(key, event.target.checked)}
              />
              <span className="min-w-0">
                <span className="block text-sm text-ash-300">{MISSION_RULE_LABELS[key]}</span>
                <span className="block text-xs text-ash-500">{MISSION_RULE_NOTES[key]}</span>
              </span>
            </label>
            {key === 'roundCr' ? (
              <fieldset className="mb-1 ml-6 flex items-center gap-4" disabled={!rules.roundCr}>
                <legend className="sr-only">CR step</legend>
                {CR_STEPS.map((step: CrStep) => (
                  <label
                    key={step}
                    className={[
                      'flex items-center gap-1.5 text-sm',
                      rules.roundCr ? 'cursor-pointer text-ash-300' : 'text-ash-500',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name="cr-step"
                      className="h-3.5 w-3.5 accent-cursed-500"
                      checked={rules.crStep === step}
                      onChange={() => setMissionRules({ crStep: step })}
                    />
                    Steps of {step}
                  </label>
                ))}
              </fieldset>
            ) : null}
          </li>
        ))}
      </ul>

    </SectionCard>
  );
}
