export const imageConfig = Object.freeze({
  maxImagesPerListing: 5,
  maxUploadBytes: 5 * 1024 * 1024,
  maxOutputBytes: 5 * 1024 * 1024,
  maxInputPixels: 25_000_000,
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 82,
  outputMimeType: "image/webp",
  acceptedMimeTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
  ] as readonly string[],
});
