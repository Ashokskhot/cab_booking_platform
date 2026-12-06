import { homedir } from 'node:os';
import { dirname, resolve, sep } from 'node:path';
import { chmod, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DocumentStorage } from './document-storage.js';

const STORAGE_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class LocalDocumentStorage implements DocumentStorage {
  private readonly root: string;

  constructor(config: ConfigService) {
    const nodeEnv = config.get<string>('nodeEnv') ?? 'development';
    if (nodeEnv === 'production') {
      throw new Error(
        'Local document storage is development-only; configure a private production storage provider',
      );
    }

    this.root = resolve(
      config.get<string>('documentStoragePath') ??
        resolve(homedir(), '.local', 'share', 'cab-booking-platform', 'documents'),
    );
  }

  async save(key: string, contents: Buffer): Promise<void> {
    const path = this.storagePath(key);
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await chmod(this.root, 0o700);
    await writeFile(path, contents, { flag: 'wx', mode: 0o600 });
  }

  async read(key: string): Promise<Buffer> {
    try {
      return await readFile(this.storagePath(key));
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new NotFoundException('Document content is unavailable');
      }

      throw error;
    }
  }

  async remove(key: string): Promise<void> {
    await unlink(this.storagePath(key));
  }

  private storagePath(key: string): string {
    if (!STORAGE_KEY_PATTERN.test(key)) {
      throw new Error('Invalid internal document storage key');
    }

    const path = resolve(this.root, key);
    if (!path.startsWith(`${this.root}${sep}`)) {
      throw new Error('Document storage path escaped its private root');
    }

    return path;
  }
}
