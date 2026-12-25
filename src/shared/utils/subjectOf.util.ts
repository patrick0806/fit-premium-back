/** `sub` of an access token this API has just signed, so it needs no verification. */
export function subjectOf(accessToken: string): string {
  const payload = Buffer.from(accessToken.split('.')[1], 'base64url').toString();
  return (JSON.parse(payload) as { sub: string }).sub;
}
