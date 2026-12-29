import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { readArchiveGallery } from "../lib/archiveApi";
import Lightbox from "./Lightbox";
import { Button } from "./ui";

export default function ArchiveImage({
  id,
  title,
  count,
}: {
  id: string;
  title: string;
  count?: number;
}) {
  const [images, setImages] = useState<string[]>([]);
  const [index, setIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const total = images.length || count;
  const label = total ? `${total} screenshot${total === 1 ? "" : "s"}` : "screenshots";
  async function show() {
    setLoading(true);
    setFailed(false);
    try {
      if (!images.length) setImages(await readArchiveGallery(id));
      setIndex(0);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <Button
        variant="secondary"
        className="mt-3"
        disabled={loading}
        onClick={show}
        aria-busy={loading}
      >
        <ImageIcon className="size-4" />
        {loading ? `Loading ${label}…` : `View ${label}`}
        <span className="sr-only"> for {title}</span>
      </Button>
      {failed && <p role="alert">Couldn’t load the screenshots. Try again.</p>}
      {images.length > 0 && <Lightbox images={images} index={index} onChange={setIndex} />}
    </>
  );
}
