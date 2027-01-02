export const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'ico', 'tif', 'tiff', 'heic', 'heif']);

export type AttachedSource = { name: string; sourceFormat?: string; kind?: string };

export function attachmentFormats(file: AttachedSource) {
  const format = (file.sourceFormat ?? file.name.normalize('NFKC').trim().split('.').at(-1)!).toLowerCase();
  // A browser can decode image types without a recognized filename extension.
  const image = file.kind ? file.kind === 'image' : imageExtensions.has(format);
  return image ? [format, 'image'] : [format];
}
