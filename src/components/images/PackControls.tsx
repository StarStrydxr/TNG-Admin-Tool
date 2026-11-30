import { useRef, useState } from 'react';

import { isShareable, type LibraryImage } from '../../domain/library';
import { PACK_EXTENSION } from '../../media/pack';
import { exportPack, importPack } from '../../services/library';
import type { ImageLibraryState } from '../../hooks/useImageLibrary';
import { BUTTON, BUTTON_PRIMARY, FIELD } from './fields';

interface PackProps {
  readonly library: ImageLibraryState;
  readonly selected: readonly LibraryImage[];
  readonly onMessage: (message: string) => void;
}

/**
 * Packs in and out. A pack is redistribution, so a picture without a licence that allows it is
 * never slipped in quietly: the export says how many, and asks whether to include them.
 */
export function PackControls({ library, selected, onMessage }: PackProps) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const uncleared = selected.filter((image) => !isShareable(image));

  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    try {
      onMessage(await task());
    } catch (cause) {
      onMessage(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  const doExport = (images: readonly LibraryImage[]) =>
    run(async () => {
      const path = await exportPack(images, name.trim() || `TNG images ${new Date().toISOString().slice(0, 10)}`);
      return `Pack of ${images.length} written to ${path}`;
    });

  const doImport = (file: File) =>
    run(async () => {
      const result = await importPack(file, library.hashes);
      library.append(result.added);
      const parts = [`${result.added.length} added from "${result.name}"`];
      if (result.duplicates.length) parts.push(`${result.duplicates.length} already in the library`);
      if (result.skipped.length) parts.push(`${result.skipped.length} could not be read: ${result.skipped.join('; ')}`);
      return `${parts.join('. ')}.`;
    });

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-void-800 px-4 py-3">
      <input
        ref={input}
        type="file"
        accept={`.${PACK_EXTENSION}`}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void doImport(file);
        }}
      />
      <button type="button" className={BUTTON} disabled={busy} onClick={() => input.current?.click()}>
        Import pack…
      </button>
      <span className="mx-1 h-6 w-px bg-void-800" aria-hidden="true" />
      <label className="flex flex-col gap-1">
        <span className="text-xs text-ash-400">Pack name</span>
        <input className={FIELD} value={name} placeholder="Tokyo at night" onChange={(event) => setName(event.target.value)} />
      </label>
      {uncleared.length === 0 ? (
        <button type="button" className={BUTTON_PRIMARY} disabled={busy || !selected.length} onClick={() => void doExport(selected)}>
          Export {selected.length || ''} as a pack
        </button>
      ) : (
        <>
          <button
            type="button"
            className={BUTTON_PRIMARY}
            disabled={busy || selected.length === uncleared.length}
            onClick={() => void doExport(selected.filter(isShareable))}
          >
            Export the {selected.length - uncleared.length} cleared
          </button>
          <button type="button" className={BUTTON} disabled={busy} onClick={() => void doExport(selected)}>
            Include all {selected.length}
          </button>
          <span className="basis-full text-[11px] text-ash-500">
            {uncleared.length} of the selected have no licence that lets them be passed on. Check them before including them.
          </span>
        </>
      )}
    </div>
  );
}
