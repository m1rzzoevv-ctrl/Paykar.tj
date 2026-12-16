import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('secret-123');
    expect(hash).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    await expect(verifyPassword('secret-123', hash)).resolves.toBe(true);
    await expect(verifyPassword('secret-124', hash)).resolves.toBe(false);
  });

  it('gives a different hash each time (random salt)', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('rejects broken stored values', async () => {
    await expect(verifyPassword('x', 'plain-text')).resolves.toBe(false);
  });
});
