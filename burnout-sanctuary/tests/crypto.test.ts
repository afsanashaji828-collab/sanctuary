import { describe, expect, it } from 'vitest';
import {
  decryptJSON, encryptJSON, newMasterKey, passphraseWrapKey, randomBytes, unwrapMaster, wrapMaster,
} from '@/lib/vault/crypto';

const FAST = 1000; // iterations only for test speed

describe('vault crypto', () => {
  it('round-trips JSON incl. Malayalam, Hindi, emoji', async () => {
    const text = ['\u0d28\u0d2e\u0d38\u0d4d\u0d15\u0d3e\u0d30\u0d02', '\u0928\u092e\u0938\u094d\u0924\u0947', '\u{1F642}'].join(' ');
    const value = { a: text, n: 3 };
    const k = await newMasterKey();
    const sealed = await encryptJSON(k, value);
    expect(await decryptJSON(k, sealed)).toEqual(value);
  });

  it('never reuses an IV across many encryptions', async () => {
    const k = await newMasterKey();
    const ivs = new Set<string>();
    for (let i = 0; i < 2000; i++) ivs.add((await encryptJSON(k, 'x')).iv);
    expect(ivs.size).toBe(2000);
  });

  it('rejects tampered ciphertext', async () => {
    const k = await newMasterKey();
    const s = await encryptJSON(k, 'secret');
    const bad = { ...s, ct: (s.ct[0] === 'A' ? 'B' : 'A') + s.ct.slice(1) };
    await expect(decryptJSON(k, bad)).rejects.toBeTruthy();
  });

  it('wrong passphrase cannot unwrap the master key', async () => {
    const salt = randomBytes(16);
    const master = await newMasterKey();
    const wrapped = await wrapMaster(master, await passphraseWrapKey('correct horse battery', salt, FAST));
    await expect(unwrapMaster(wrapped, await passphraseWrapKey('wrong horse battery', salt, FAST))).rejects.toBeTruthy();
    const ok = await unwrapMaster(wrapped, await passphraseWrapKey('correct horse battery', salt, FAST));
    expect(ok.type).toBe('secret');
  });

  it('working key is non-extractable', async () => {
    const salt = randomBytes(16);
    const master = await newMasterKey();
    const wk = await passphraseWrapKey('correct horse battery', salt, FAST);
    const wrapped = await wrapMaster(master, wk);
    const working = await unwrapMaster(wrapped, wk, false);
    expect(working.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', working)).rejects.toBeTruthy();
  });
});
