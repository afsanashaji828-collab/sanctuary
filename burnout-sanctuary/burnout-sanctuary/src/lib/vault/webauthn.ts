import { randomBytes } from './crypto';

// WebAuthn PRF gives us a device-bound secret released only after biometric/PIN verification.
// This is a local unlock method. It is NOT server-side authentication. Browser support varies.
type PrfCreateResult = { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } } };
type PrfGetResult = { prf?: { results?: { first?: ArrayBuffer } } };

const prfInput = (salt: Uint8Array<ArrayBuffer>) =>
  ({ prf: { eval: { first: salt } } }) as unknown as AuthenticationExtensionsClientInputs;

export async function biometricAvailable(): Promise<boolean> {
  try {
    return (
      typeof window !== 'undefined' &&
      !!window.PublicKeyCredential &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch {
    return false;
  }
}

export async function registerCredential(prfSalt: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: 'Sanctuary', id: location.hostname },
      user: { id: randomBytes(16), name: 'vault', displayName: 'Vault' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60000,
      extensions: prfInput(prfSalt),
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error('cancelled');
  const ext = cred.getClientExtensionResults() as unknown as PrfCreateResult;
  if (!ext.prf?.enabled && !ext.prf?.results?.first) throw new Error('prf-unsupported');
  return new Uint8Array(cred.rawId.slice(0));
}

export async function getSecret(credId: Uint8Array<ArrayBuffer>, prfSalt: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  const a = (await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: credId }],
      userVerification: 'required',
      timeout: 60000,
      extensions: prfInput(prfSalt),
    },
  })) as PublicKeyCredential | null;
  const first = (a?.getClientExtensionResults() as unknown as PrfGetResult | undefined)?.prf?.results?.first;
  if (!first) throw new Error('prf-failed');
  return first;
}
