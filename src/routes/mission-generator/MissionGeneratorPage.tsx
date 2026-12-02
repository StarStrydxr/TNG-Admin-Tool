import { GeneratorPanel } from '../../components/generator/GeneratorPanel';
import { MissionRules } from '../../components/generator/MissionRules';
import { MISSION_SPEC } from '../../generators/specs';

/** The generator, and under it the soft rules that shape what it rolls (Dan, 2 Dec 2026). */
export function MissionGeneratorPage() {
  return (
    <div className="flex flex-col gap-6">
      <GeneratorPanel specs={[MISSION_SPEC]} />
      <div className="max-w-4xl">
        <MissionRules />
      </div>
    </div>
  );
}
