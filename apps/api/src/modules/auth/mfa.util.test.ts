import { describe, expect, it } from 'vitest';
import {
  buildOtpAuthUri,
  computeTotpAt,
  decryptMfaSecret,
  encryptMfaSecret,
  generateBackupCodes,
  generateMfaSecret,
  normalizeBackupCode,
  verifyTotpCode,
} from './mfa.util';

describe('mfa.util', () => {
  it('generates valid Base32 secret and otpauth URI', () => {
    const secret = generateMfaSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const uri = buildOtpAuthUri('platform@hislite.local', secret);
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain(`secret=${secret}`);
    expect(uri).toContain('SPHEAR%20Admin');
  });

  it('encrypts and decrypts MFA secret with AES-GCM', () => {
    const secret = generateMfaSecret();
    const enc = encryptMfaSecret(secret);
    expect(enc.startsWith('v1.')).toBe(true);
    expect(decryptMfaSecret(enc)).toBe(secret);
  });

  it('verifies TOTP within window and prevents replay on same/prior step', () => {
    const secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
    const nowMs = 1_700_000_000_000;
    const step = Math.floor(nowMs / 1000 / 30);
    const code = computeTotpAt(secret, step);

    const ok = verifyTotpCode(secret, code, null, 1, nowMs);
    expect(ok.valid).toBe(true);
    expect(ok.step).toBe(step);

    const replay = verifyTotpCode(secret, code, ok.step, 1, nowMs);
    expect(replay.valid).toBe(false);

    const bad = verifyTotpCode(secret, '000000', null, 1, nowMs);
    expect(bad.valid).toBe(false);
  });

  it('generates formatted backup codes and normalizes input', () => {
    const codes = generateBackupCodes(8);
    expect(codes).toHaveLength(8);
    for (const c of codes) {
      expect(c).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
      expect(normalizeBackupCode(c.toLowerCase())).toHaveLength(8);
    }
  });
});

