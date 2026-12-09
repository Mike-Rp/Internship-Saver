import { useCallback, useEffect, useRef } from "react";

export default function useImagePreviews(open: boolean) {
  const urls = useRef(new Set<string>());
  useEffect(() => {
    if (!open) return;
    const current = urls.current;
    return () => {
      current.forEach((url) => URL.revokeObjectURL(url));
      current.clear();
    };
  }, [open]);
  return useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    urls.current.add(url);
    return url;
  }, []);
}
