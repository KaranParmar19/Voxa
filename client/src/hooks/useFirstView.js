import { useEffect, useRef, useState } from "react";

// Leave the complete illustration visible when viewport observation is unavailable.
export function useFirstView(threshold) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < threshold) return;
      observer.disconnect();
      setVisible(true);
    }, { threshold });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, visible];
}
