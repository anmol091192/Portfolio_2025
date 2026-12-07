import { useEffect, useState } from 'react';
import afterLoad from '../utils/afterLoad';

/**
 * True once `ref`'s element comes within `margin` of the viewport, checked
 * only after the page has loaded (afterLoad). For the backdrop photos:
 * native loading="lazy" starts any image within Chrome's distance threshold
 * during the first render, which put ~1 MB of off-screen photos ahead of
 * the hero text (Lighthouse mobile LCP 2.8 s -> 0.8 s without them). Stays
 * true once set. Without IntersectionObserver it is simply true after load.
 */
const useNearViewport = (ref, margin = '150% 0px') => {
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (near) return undefined;
    let observer = null;
    const cancel = afterLoad(() => {
      const el = ref.current;
      if (!el || typeof IntersectionObserver === 'undefined') {
        setNear(true);
        return;
      }
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer.disconnect();
            setNear(true);
          }
        },
        { rootMargin: margin }
      );
      observer.observe(el);
    });
    return () => {
      cancel();
      observer?.disconnect();
    };
  }, [near, ref, margin]);

  return near;
};

export default useNearViewport;
