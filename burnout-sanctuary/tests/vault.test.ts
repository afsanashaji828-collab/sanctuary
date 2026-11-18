import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import * as vault from '@/lib/vault';
import { getDb } from '@/lib/vault/db';
import type { Session } from '@/lib/types';

const session = (id: string): Session => ({
  id, persona: 'friend', mode: 'listen', title: 'My terrible week', startedAt: 1, updatedAt: 2,
  messages: [{ role: 'user', content: 'my manager is a nightmare' }],
});

describe('vault lifecycle', () => {
  it('create, lock, wrong pass, unlock, store, backup, burn', async () => {
    expect(await vault.status()).toBe('none');
    await vault.createVault('a long private passphrase', 100_000);
    expect(vault.isUnlocked()).toBe(true);

    await vault.setPrefs({ name: 'Mira' });
    const id = vault.newId();
    await vault.saveSession(session(id));
    await vault.addMood({ t: 1, value: 4, phase: 'before', sessionId: id });
    await vault.addSummary('Stressed about manager.');

    // ciphertext only at rest
    const raw = JSON.stringify(await (await getDb()).getAll('records'));
    expect(raw).not.toContain('manager');
    expect(raw).not.toContain('nightmare');

    vault.lock();
    expect(vault.isUnlocked()).toBe(false);
    expect(await vault.unlockWithPassphrase('wrong passphrase!!')).toBe(false);
    expect(vault.isUnlocked()).toBe(false);
    expect(await vault.unlockWithPassphrase('a long private passphrase')).toBe(true);

    const list = await vault.listSessions();
    expect(list).toHaveLength(1);
    expect(list[0].messages[0].content).toContain('manager');
    expect(await vault.recentSummary()).toContain('Stressed');

    // backup round trip
    const backup = await vault.exportBackup();
    expect(backup).not.toContain('nightmare');
    await vault.burn();
    expect(await vault.status()).toBe('none');
    expect(await (await getDb()).getAll('records')).toHaveLength(0);

    expect(await vault.importBackup(backup)).toBe(true);
    expect(await vault.unlockWithPassphrase('a long private passphrase')).toBe(true);
    expect(await vault.listSessions()).toHaveLength(1);
    expect((await vault.getPrefs()).name).toBe('Mira');
  });

  it('rejects malformed backups', async () => {
    expect(await vault.importBackup('not json')).toBe(false);
    expect(await vault.importBackup(JSON.stringify({ format: 'x' }))).toBe(false);
  });
});
