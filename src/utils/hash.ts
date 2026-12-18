/**
 * Simple deterministic client-side password hash for demo persistence.
 * Never used for real production cryptography, but prevents storing plain-text passwords in localStorage.
 */
export function hashPassword(password: string): string {
  const salt = 'dropoutguard_v1_salt_';
  const input = salt + password;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return 'dg_h1_' + combined.toString(36) + '_' + (h1 >>> 0).toString(16);
}
