import { useRef, useState } from 'react';

import { IMAGE_ACCEPT_ATTR } from '../../domain/image';
import { normaliseTags } from '../../domain/library';
import { addFiles, type AddResult } from '../../services/library';
import type { ImageLibraryState } from '../../hooks/useImageLibrary';
import { CaptionFields, type CaptionDraft } from './CaptionFields';
import { BUTTON, BUTTON_PRIMARY } from './fields';

interface AddImagesProps {
  readonly library: ImageLibraryState;
  readonly onDone: (result: AddResult) => void;
}

const EMPTY: CaptionDraft = { tags: '', licence: '', credit: '', source: '' };

/**
 * Add pictures: pick or drop any number, give the batch its caption once (a batch usually comes
 * from one place, under one licence), and add. Each can be retitled and retagged afterwards.
 */
export function AddImages({ library, onDone }: AddImagesProps) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<readonly File[]>([]);
  const [caption, setCaption] = useState<CaptionDraft>(EMPTY);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const take = (list: FileList | null) => {
    const picked = [...(list ?? [])].filter((file) => /^image\/(png|jpeg|webp|gif)$/.test(file.type));
    if (picked.length) setFiles((old) => [...old, ...picked]);
  };

  const add = async () => {
    setProgress(0);
    const result = await addFiles(files, { ...caption, tags: normaliseTags(caption.tags) }, library.hashes, setProgress);
    library.append(result.added);
    setProgress(null);
    setFiles([]);
    onDone(result);
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        take(event.dataTransfer.files);
      }}
      className={['rounded-md border px-4 py-3 transition-colors', dragging ? 'border-cursed-500 bg-cursed-600/10' : 'border-dashed border-void-700'].join(' ')}
    >
      <input
        ref={input}
        type="file"
        multiple
        accept={IMAGE_ACCEPT_ATTR}
        className="sr-only"
        onChange={(event) => {
          take(event.target.files);
          event.target.value = '';
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={BUTTON} disabled={progress !== null} onClick={() => input.current?.click()}>
          Add pictures…
        </button>
        <span className="text-xs text-ash-500">
          {files.length ? `${files.length} ready to add` : 'or drop them here — PNG, JPEG, WebP or GIF, as many as you like'}
        </span>
      </div>

      {files.length ? (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-ash-400">Details for all {files.length}; each can be changed after.</p>
          <CaptionFields value={caption} onChange={(patch) => setCaption((old) => ({ ...old, ...patch }))} />
          <div className="flex items-center gap-2">
            <button type="button" className={BUTTON_PRIMARY} disabled={progress !== null} onClick={() => void add()}>
              {progress === null ? `Add ${files.length} picture${files.length === 1 ? '' : 's'}` : `Adding… ${Math.round(progress * 100)}%`}
            </button>
            <button type="button" className={BUTTON} disabled={progress !== null} onClick={() => setFiles([])}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
