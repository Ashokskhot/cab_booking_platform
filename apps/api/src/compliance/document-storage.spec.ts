import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { NotFoundException } from '@nestjs/common';
import { LocalDocumentStorage } from './local-document.storage.js';

describe('LocalDocumentStorage', () => {
  let root: string;
  let storage: LocalDocumentStorage;
  const validKey = '11111111-1111-4111-8111-111111111111';

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'cab-documents-'));
    storage = new LocalDocumentStorage(
      new ConfigService({
        nodeEnv: 'test',
        documentStoragePath: root,
      }),
    );
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('stores a private file and retrieves it', async () => {
    await storage.save(validKey, Buffer.from('private document'));
    await expect(storage.read(validKey)).resolves.toEqual(
      Buffer.from('private document'),
    );
    const metadata = await stat(join(root, validKey));
    expect(metadata.isFile()).toBe(true);
  });

  it('maps missing files to NotFoundException', async () => {
    await expect(storage.read(validKey)).rejects.toThrow(NotFoundException);
  });

  it('rejects invalid storage keys', async () => {
    await expect(storage.save('../outside', Buffer.from('data'))).rejects.toThrow(
      'Invalid internal document storage key',
    );
  });

  it('deletes stored files', async () => {
    await storage.save(validKey, Buffer.from('delete me'));
    await storage.remove(validKey);
    await expect(storage.read(validKey)).rejects.toThrow(NotFoundException);
  });

  it('refuses production startup', () => {
    expect(
      () =>
        new LocalDocumentStorage(
          new ConfigService({
            nodeEnv: 'production',
            documentStoragePath: root,
          }),
        ),
    ).toThrow('Local document storage is development-only');
  });
});
