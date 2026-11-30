import { useId } from 'react';

import { LICENCES, TAG_SUGGESTIONS, isShareable, needsCredit } from '../../domain/library';
import { FIELD } from './fields';

export interface CaptionDraft {
  /** Comma-separated, as typed. */
  readonly tags: string;
  readonly licence: string;
  readonly credit: string;
  readonly source: string;
}

interface CaptionFieldsProps {
  readonly value: CaptionDraft;
  readonly onChange: (patch: Partial<CaptionDraft>) => void;
}

const ALL_TAGS = Object.values(TAG_SUGGESTIONS).flat();

/** Tags, licence, credit and source — for one picture, or a batch being added together. */
export function CaptionFields({ value, onChange }: CaptionFieldsProps) {
  const id = useId();
  const lastTag = value.tags.split(',').pop()?.trim().toLowerCase() ?? '';
  const offered = ALL_TAGS.filter((tag) => !lastTag || tag.startsWith(lastTag)).slice(0, 12);
  const shareable = isShareable({ licence: value.licence });

  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="col-span-2 flex flex-col gap-1">
        <span className="text-xs text-ash-400">Tags, separated by commas</span>
        <input className={FIELD} value={value.tags} placeholder="street, night, tokyo" onChange={(event) => onChange({ tags: event.target.value })} />
        <span className="flex flex-wrap gap-1">
          {offered.map((tag) => (
            <button
              key={tag}
              type="button"
              className="rounded border border-void-800 px-1.5 py-0.5 text-[11px] text-ash-500 hover:border-void-600 hover:text-ash-300"
              onClick={() => {
                const parts = value.tags.split(',').map((part) => part.trim()).filter(Boolean);
                if (lastTag && tag.startsWith(lastTag)) parts.pop();
                if (!parts.includes(tag)) parts.push(tag);
                onChange({ tags: `${parts.join(', ')}, ` });
              }}
            >
              {tag}
            </button>
          ))}
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Licence</span>
        <input className={FIELD} list={`${id}-licences`} value={value.licence} placeholder="CC0, Public domain, Own work…" onChange={(event) => onChange({ licence: event.target.value })} />
        <datalist id={`${id}-licences`}>
          {LICENCES.map((licence) => (
            <option key={licence} value={licence} />
          ))}
        </datalist>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Credit</span>
        <input className={FIELD} value={value.credit} placeholder="Photo: name, where" onChange={(event) => onChange({ credit: event.target.value })} />
      </label>
      <label className="col-span-2 flex flex-col gap-1">
        <span className="text-xs text-ash-400">Source</span>
        <input className={FIELD} value={value.source} placeholder="The page it came from, or a note" onChange={(event) => onChange({ source: event.target.value })} />
      </label>
      <p className="col-span-2 text-[11px] text-ash-500">
        {!value.licence.trim()
          ? 'No licence yet: the picture can be used here, but a pack will ask before passing it on.'
          : !shareable
            ? 'Not a licence this app knows lets a picture be passed on. A pack will ask before including it.'
            : needsCredit({ licence: value.licence, credit: value.credit })
              ? 'This licence needs the author credited — fill in Credit and it travels with the picture.'
              : 'Free to pass on in a pack; the credit travels with it.'}
      </p>
    </div>
  );
}
