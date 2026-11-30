import { useEffect, useRef, useState } from 'react';

import { readImage } from '../../services/images';

interface ThumbProps {
  readonly image: string;
  readonly className?: string;
}

/**
 * A library picture, loaded only once it scrolls into view — a library of a few hundred would
 * otherwise read every file over the bridge the moment the page opens.
 */
export function LibraryThumb({ image, className = '' }: ThumbProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '200px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    void readImage(image).then((loaded) => {
      if (!live) return;
      setUrl(loaded);
      setMissing(loaded === null);
    });
    return () => {
      live = false;
    };
  }, [visible, image]);

  return (
    <div ref={ref} className={`overflow-hidden bg-void-950 ${className}`}>
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center px-2 text-center text-[11px] text-ash-500">
          {missing ? 'Missing from the images folder' : ''}
        </span>
      )}
    </div>
  );
}
