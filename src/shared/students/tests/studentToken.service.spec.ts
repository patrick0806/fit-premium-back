import { describe, expect, it, vi } from 'vitest';
import { StudentTokenService } from '../studentToken.service';

const SECRET = 'a-secret-only-for-this-test-32-bytes';

function claimsOf(token: string) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
}

describe('StudentTokenService', () => {
  it('issues tokens of the student audience that last 15 minutes', async () => {
    const storage = { refreshTokens: { saveRefreshToken: vi.fn() } };
    const mfa = { isEnrolled: vi.fn().mockResolvedValue(false) };
    const values: Record<string, string> = {
      JWT_SECRET: SECRET,
      APP_URL: 'https://app.example.test/path',
    };
    const config = { getOrThrow: vi.fn((name: string) => values[name]) };
    const service = new StudentTokenService(
      storage as never,
      mfa as never,
      config as never,
    );

    const { accessToken } = await service.issue('student:s1');

    const claims = claimsOf(accessToken);
    expect(claims).toMatchObject({ sub: 'student:s1', aud: 'student-app',
      iss: 'https://app.example.test',
    });
    expect(claims.exp - claims.iat).toBe(15 * 60);
  });
});
