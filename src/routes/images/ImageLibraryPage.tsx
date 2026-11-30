import { useCallback, useMemo, useState } from 'react';

import { SectionCard } from '../../components/SectionCard';
import { AddImages } from '../../components/images/AddImages';
import { ImageDetails } from '../../components/images/ImageDetails';
import { LibraryBrowser } from '../../components/images/LibraryBrowser';
import { PackControls } from '../../components/images/PackControls';
import { BUTTON } from '../../components/images/fields';
import type { LibraryImage } from '../../domain/library';
import { useAnnouncer } from '../../hooks/useAnnouncer';
import { useImageLibrary } from '../../hooks/useImageLibrary';

/**
 * The image library: pictures kept for reuse in missions and situations, shared between staff
 * as packs. See `domain/library.ts`.
 */
export function ImageLibraryPage() {
  const library = useImageLibrary();
  const { announce } = useAnnouncer();
  const [activeId, setActiveId] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState<readonly LibraryImage[]>([]);
  const [message, setMessage] = useState('');

  const active = library.images.find((image) => image.id === activeId) ?? null;
  const chosen = useMemo(() => library.images.filter((image) => selected.has(image.id)), [library.images, selected]);
  const say = useCallback((text: string) => {
    setMessage(text);
    announce(text);
  }, [announce]);

  const toggle = (image: LibraryImage) =>
    setSelected((old) => {
      const next = new Set(old);
      if (next.has(image.id)) next.delete(image.id);
      else next.add(image.id);
      return next;
    });

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title="Image Library"
        description="Pictures kept for reuse. Pick one for a mission or a situation with “From library…” beside any picture; share them with other staff as a pack."
      >
        <div className="space-y-3">
          <AddImages
            library={library}
            onDone={(result) => {
              const parts = [`${result.added.length} added`];
              if (result.duplicates.length) parts.push(`${result.duplicates.length} already in the library`);
              if (result.failed.length) parts.push(`${result.failed.length} failed: ${result.failed.join('; ')}`);
              say(`${parts.join('. ')}.`);
            }}
          />
          <PackControls library={library} selected={chosen} onMessage={say} />
          <div className="flex flex-wrap items-center gap-2 text-xs text-ash-500">
            <span>{selected.size} chosen for a pack</span>
            <button type="button" className={BUTTON} onClick={() => setSelected(new Set(shown.map((image) => image.id)))}>
              Choose all shown
            </button>
            <button type="button" className={BUTTON} disabled={!selected.size} onClick={() => setSelected(new Set())}>
              Clear
            </button>
          </div>
          {message ? (
            <p className="text-xs text-ash-300" role="status">
              {message}
            </p>
          ) : null}
          {library.error ? (
            <p className="text-xs text-blood-500" role="alert">
              {library.error}
            </p>
          ) : null}
        </div>
      </SectionCard>

      <div className={`grid gap-4 ${active ? 'lg:grid-cols-[1fr_22rem]' : ''}`}>
        <SectionCard title="Pictures">
          {library.loaded ? (
            <LibraryBrowser
              images={library.images}
              activeId={activeId}
              onOpen={(image) => setActiveId(image.id)}
              selected={selected}
              onToggle={toggle}
              onFiltered={setShown}
              openLabel="Edit"
            />
          ) : (
            <p className="text-sm text-ash-500">Loading…</p>
          )}
        </SectionCard>
        {active ? <ImageDetails image={active} library={library} onClose={() => setActiveId('')} /> : null}
      </div>
    </div>
  );
}
