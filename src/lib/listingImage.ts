import { validateScreenshots } from "./screenshots";

// Re-encode pixels to remove metadata and cap the database payload.
export async function listingImage(file: File) {
  const { error } = validateScreenshots([file]);
  if (error) throw Error(error);
  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > 32000000)
      throw Error("Crop the screenshot to the listing and try again.");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw Error("Image preview unavailable.");
    for (const edge of [2000, 1600, 1200, 900]) {
      const scale = Math.min(1, edge / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.86);
      if (url.startsWith("data:image/jpeg;base64,") && url.length < 682680) return url;
    }
    throw Error("Crop the screenshot to the listing and try again.");
  } finally {
    image.close();
  }
}
