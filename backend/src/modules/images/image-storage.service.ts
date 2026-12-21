import { randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  unlink,
  writeFile,
} from "node:fs/promises";
import { resolve, join } from "node:path";

export interface StoredImage {
  storageKey: string;
}

export interface ImageStorage {
  save(buffer: Buffer): Promise<StoredImage>;
  read(storageKey: string): Promise<Buffer>;
  remove(storageKey: string): Promise<void>;
}

const storageKeyPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/;

export class LocalImageStorage implements ImageStorage {
  private readonly directory: string;

  constructor(directory: string) {
    this.directory = resolve(directory);
  }

  private filePath(storageKey: string): string {
    if (!storageKeyPattern.test(storageKey)) {
      throw new Error("Invalid image storage key.");
    }

    return join(this.directory, storageKey);
  }

  async save(buffer: Buffer): Promise<StoredImage> {
    await mkdir(this.directory, {
      recursive: true,
    });

    const storageKey = `${randomUUID()}.webp`;

    await writeFile(
      this.filePath(storageKey),
      buffer,
      {
        flag: "wx",
        mode: 0o600,
      },
    );

    return { storageKey };
  }

  async read(storageKey: string): Promise<Buffer> {
    return readFile(this.filePath(storageKey));
  }

  async remove(storageKey: string): Promise<void> {
    try {
      await unlink(this.filePath(storageKey));
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return;
      }

      throw error;
    }
  }
}

export const imageStorage: ImageStorage =
  new LocalImageStorage(
    process.env.IMAGE_STORAGE_DIRECTORY ??
      resolve(process.cwd(), "storage", "listing-images"),
  );
