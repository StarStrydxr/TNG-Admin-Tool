import { useEffect, useState } from 'react';

import { normaliseTags, type LibraryImage } from '../../domain/library';
import type { ImageLibraryState } from '../../hooks/useImageLibrary';
import { CaptionFields, type CaptionDraft } from './CaptionFields';
import { BUTTON, BUTTON_PRIMARY, FIELD } from './fields';
import { LibraryThumb } from './LibraryThumb';

interface DetailsProps {
  readonly image: LibraryImage;
  readonly library: ImageLibraryState;
  readonly onClose: () => void;
}

const draftOf = (image: LibraryImage): CaptionDraft & { title: string } => ({
  title: image.title,
  tags: image.tags.join(', '),
  licence: image.licence,
  credit: image.credit,
  source: image.source,
});

/** One picture, large, with its caption to edit. Deleting asks twice. */
export function ImageDetails({ image, library, onClose }: DetailsProps) {
  const [draft, setDraft] = useState(() => draftOf(image));
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(draftOf(image));
    setConfirming(false);
    setSaved(false);
  }, [image]);

  const save = async () => {
    await library.update({
      ...image,
      title: draft.title.trim() || 'Untitled',
      tags: normaliseTags(draft.tags),
      licence: draft.licence.trim(),
      credit: draft.credit.trim(),
      source: draft.source.trim(),
    });
    setSaved(true);
  };

  return (
    <section aria-label={`Details of ${image.title}`} className="space-y-3 rounded-md border border-void-800 bg-void-900 p-4">
      <LibraryThumb image={image.image} className="aspect-video w-full rounded" />
      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Title</span>
        <input className={FIELD} value={draft.title} onChange={(event) => setDraft((old) => ({ ...old, title: event.target.value }))} />
      </label>
      <CaptionFields value={draft} onChange={(patch) => { setSaved(false); setDraft((old) => ({ ...old, ...patch })); }} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BUTTON_PRIMARY} onClick={() => void save()}>
          Save
        </button>
        <button type="button" className={BUTTON} onClick={onClose}>
          Close
        </button>
        <button
          type="button"
          className={`${BUTTON} ml-auto enabled:hover:border-blood-500 enabled:hover:text-blood-500`}
          onClick={() => (confirming ? void library.remove(image).then(onClose) : setConfirming(true))}
        >
          {confirming ? 'Delete — click again to confirm' : 'Delete'}
        </button>
      </div>
      <p className="text-[11px] text-ash-500" role="status">
        {saved ? 'Saved.' : 'Records that already use this picture keep their own copy if it is deleted.'}
      </p>
    </section>
  );
}
