import type { MsgFn } from "@lit/localize";
import { languageOf, loadMessages } from "@webwriter/widget/messages";
import { checkFileSize, sharedMessages } from "@webwriter/widget/messages/shared";
import { type Dimension } from "../../model/types";

const MIN_IMAGE_SIDE = 200;
const MAX_ENCODED_SIDE = 1024;
const ENCODED_TYPE = "image/webp";
const ENCODED_QUALITY = 0.8;

interface ImportedImage {
  src: string;
  width: number;
  height: number;
}

/** Bound the source before encoding it and reject oversized originals even in the fallback. */
export async function importImage(host: HTMLElement, file: File, msg: MsgFn): Promise<ImportedImage> {
  await checkFileSize(host, file, 8);
  const unreadable = () => new Error(msg("This file could not be read. Please try again or choose a different file."));
  const checkPixels = async ({ width, height }: Dimension) => {
    if (!width || !height) throw unreadable();
    if (width * height > 64_000_000) {
      const messages = await loadMessages(sharedMessages, languageOf(host)).catch(() => sharedMessages.defaults);
      throw new Error(messages.fileTooLarge("64 MP"));
    }
  };
  if (file.type !== "image/svg+xml" && file.type !== "image/gif") {
    const bitmap = typeof createImageBitmap === "function" ? await createImageBitmap(file).catch(() => null) : null;
    if (bitmap) {
      try {
        await checkPixels(bitmap);
        const compressed = await compressImage(bitmap).catch(() => null);
        if (compressed) return compressed;
      } finally {
        bitmap.close();
      }
    }
  }
  // Preserve vector graphics, animations and pictures the canvas could not encode.
  const original = await embedOriginalImage(file).catch(() => null);
  if (!original) throw unreadable();
  await checkPixels(original);
  return original;
}

async function compressImage(bitmap: ImageBitmap): Promise<ImportedImage> {
  const scale = Math.min(
    1,
    MAX_ENCODED_SIDE / Math.min(bitmap.width, bitmap.height),
    8192 / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not get 2d canvas context");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, ENCODED_TYPE, ENCODED_QUALITY),
  );
  if (!blob) throw new Error("Could not encode image");

  const src = await readAsDataUrl(blob);
  return { src, width: canvas.width, height: canvas.height };
}

async function embedOriginalImage(file: File): Promise<ImportedImage> {
  const src = await readAsDataUrl(file);
  const { width, height } = await measureImage(src);
  return { src, width, height };
}

async function measureImage(src: string): Promise<Dimension> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return {
    width: image.naturalWidth || MIN_IMAGE_SIDE,
    height: image.naturalHeight || MIN_IMAGE_SIDE,
  };
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reader.onabort = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function filterImageFiles(files: FileList | undefined | null): File[] {
  if (!files) return [];
  return Array.from(files).filter((file) => file.type.startsWith("image/"));
}

export function pickImageFiles(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;

    input.addEventListener("change", () =>
      resolve(filterImageFiles(input.files)),
    );
    input.addEventListener("cancel", () => resolve([]));

    input.click();
  });
}

export function countImageItems(items: DataTransferItemList): number {
  return Array.from(items).filter(
    (item) => item.kind === "file" && item.type.startsWith("image/"),
  ).length;
}

export function displayDimension(size: Dimension): Dimension {
  const scale = MIN_IMAGE_SIDE / Math.min(size.width, size.height);
  return {
    width: Math.round(size.width * scale),
    height: Math.round(size.height * scale),
  };
}
