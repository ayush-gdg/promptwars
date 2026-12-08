import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  newSessionToken,
  normalizeUsername,
  validUsername,
  verifyPassword,
} from '../lib/accounts';

describe('account helpers', () => {
  it('normalizes usernames consistently', () => {
    expect(normalizeUsername('  Aman Khan ')).toBe('amankhan');
    expect(normalizeUsername('User_123')).toBe('user_123');
  });

  it('validates username format', () => {
    expect(validUsername('aman')).toBe(true);
    expect(validUsername('user_123')).toBe(true);
    expect(validUsername('ab')).toBe(false);
    expect(validUsername('has space')).toBe(false);
    expect(validUsername('bad!name')).toBe(false);
  });

  it('hashes and verifies passwords with a random salt', () => {
    const first = hashPassword('password123');
    const second = hashPassword('password123');
    expect(first).not.toBe(second);
    expect(verifyPassword('password123', first)).toBe(true);
    expect(verifyPassword('wrong-password', first)).toBe(false);
    expect(verifyPassword('password123', 'malformed')).toBe(false);
  });

  it('creates unique opaque session tokens', () => {
    const first = newSessionToken();
    const second = newSessionToken();
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).not.toBe(second);
  });
});
