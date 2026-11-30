import { useCallback, useEffect, useMemo, useState } from 'react';

import type { LibraryImage } from '../domain/library';
import { deleteLibraryImage, listLibrary, saveLibraryImage } from '../services/library';

/** The library as loaded from disk, and the edits that keep it in step. */
export function useImageLibrary() {
  const [images, setImages] = useState<readonly LibraryImage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setImages(await listLibrary());
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Hashes already held, so a picture is never added twice. */
  const hashes = useMemo(() => new Set(images.map((image) => image.hash).filter(Boolean)), [images]);

  const update = useCallback(async (image: LibraryImage) => {
    const next = { ...image, updatedAt: new Date().toISOString() };
    await saveLibraryImage(next);
    setImages((old) => old.map((candidate) => (candidate.id === next.id ? next : candidate)));
  }, []);

  const remove = useCallback(async (image: LibraryImage) => {
    await deleteLibraryImage(image);
    setImages((old) => old.filter((candidate) => candidate.id !== image.id));
  }, []);

  const append = useCallback((added: readonly LibraryImage[]) => {
    setImages((old) => [...added, ...old]);
  }, []);

  return { images, loaded, error, setError, refresh, hashes, update, remove, append };
}

export type ImageLibraryState = ReturnType<typeof useImageLibrary>;
