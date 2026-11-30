import { useEffect, useMemo, useState } from 'react';

import { isShareable, searchLibrary, tagCounts, type LibraryImage } from '../../domain/library';
import { FIELD } from './fields';
import { LibraryThumb } from './LibraryThumb';

interface BrowserProps {
  readonly images: readonly LibraryImage[];
  /** Click a picture. */
  readonly onOpen: (image: LibraryImage) => void;
  readonly activeId?: string;
  /** With these, each picture gets a box for choosing it for a pack. */
  readonly selected?: ReadonlySet<string>;
  readonly onToggle?: (image: LibraryImage) => void;
  /** What the filtered set is, for a "select all shown". */
  readonly onFiltered?: (images: readonly LibraryImage[]) => void;
  readonly openLabel: string;
}

/** Search, tag chips and the grid. Shared by the library page and the picker. */
export function LibraryBrowser({ images, onOpen, activeId, selected, onToggle, onFiltered, openLabel }: BrowserProps) {
  const [text, setText] = useState('');
  const [tags, setTags] = useState<readonly string[]>([]);
  const shown = useMemo(() => searchLibrary(images, { text, tags }), [images, text, tags]);
  const chips = useMemo(() => tagCounts(images).slice(0, 18), [images]);
  useEffect(() => onFiltered?.(shown), [shown, onFiltered]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={`${FIELD} min-w-[14rem] flex-1`}
          type="search"
          value={text}
          placeholder="Search titles, tags, credits"
          aria-label="Search the image library"
          onChange={(event) => setText(event.target.value)}
        />
        <span className="text-xs text-ash-500">
          {shown.length} of {images.length}
        </span>
      </div>
      {chips.length ? (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by tag">
          {chips.map(({ tag, count }) => {
            const on = tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={on}
                className={`rounded border px-2 py-0.5 text-xs transition-colors ${on ? 'border-cursed-500 bg-cursed-600/15 text-ash-100' : 'border-void-700 text-ash-400 hover:text-ash-200'}`}
                onClick={() => setTags((old) => (on ? old.filter((t) => t !== tag) : [...old, tag]))}
              >
                {tag} <span className="text-ash-500">{count}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {shown.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3">
          {shown.map((image) => (
            <li
              key={image.id}
              className={`group relative overflow-hidden rounded-md border bg-void-900 ${activeId === image.id ? 'border-cursed-500' : 'border-void-800'}`}
            >
              <button type="button" className="block w-full text-left" onClick={() => onOpen(image)} aria-label={`${openLabel}: ${image.title}`}>
                <LibraryThumb image={image.image} className="aspect-[4/3] w-full" />
                <span className="block truncate px-2 pt-1.5 text-xs text-ash-200">{image.title}</span>
                <span className="block truncate px-2 pb-2 text-[11px] text-ash-500">
                  {image.tags.slice(0, 4).join(' · ') || 'No tags'}
                  {!isShareable(image) ? <span className="text-blood-500"> · no licence</span> : null}
                </span>
              </button>
              {selected && onToggle ? (
                <label className="absolute left-1.5 top-1.5 flex items-center rounded bg-void-950/80 p-1">
                  <input type="checkbox" checked={selected.has(image.id)} onChange={() => onToggle(image)} aria-label={`Choose ${image.title} for a pack`} />
                </label>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-ash-500">
          {images.length ? 'Nothing matches. Clear a tag or the search.' : 'No pictures yet. Add some, or import a pack.'}
        </p>
      )}
    </div>
  );
}
