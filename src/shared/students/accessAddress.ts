/** Where the students of an organization sign in, on the frontend. */
export const studentAccessAddress = (appUrl: string, slug: string) =>
  `${appUrl.replace(/\/$/, '')}/p/${slug}/aluno`;
