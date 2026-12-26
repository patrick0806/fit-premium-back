/** Claims of an access token this API has just signed. */
export const claimsOf = (accessToken: string): Record<string, unknown> =>
  JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString());
