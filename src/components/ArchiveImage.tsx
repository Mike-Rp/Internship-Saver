import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { readArchiveGallery } from "../lib/archiveApi";
import Lightbox from "./Lightbox";
import { Button } from "./ui";

export default function ArchiveImage({ id, title }: { id: string; title: string }) {
  const [images, setImages] = useState<string[]>([]);
  const [index, setIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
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
        aria-label={"View screenshots for " + title}
      >
        <ImageIcon className="size-4" />
        {loading ? "Loading…" : "View screenshots"}
      </Button>
      {failed && <p role="alert">Couldn’t load the screenshots. Try again.</p>}
      {images.length > 0 && <Lightbox images={images} index={index} onChange={setIndex} />}
    </>
  );
}
