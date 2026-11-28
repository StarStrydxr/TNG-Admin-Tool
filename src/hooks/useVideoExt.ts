import { useEffect, useState } from 'react';

import { videoExtension } from '../services/animation';

/**
 * What a video export will be written as here — 'mp4', 'webm', or null where none can be — for
 * the button's label. Asked once; the answer depends on the machine, not on the card.
 */
export function useVideoExt(): 'mp4' | 'webm' | null {
  const [ext, setExt] = useState<'mp4' | 'webm' | null>(null);
  useEffect(() => {
    let cancelled = false;
    void videoExtension().then((value) => {
      if (!cancelled) setExt(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return ext;
}
