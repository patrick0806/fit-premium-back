/** Fixed address of an organization for its students, on the frontend. */
export const studentAccessAddress = (appUrl: string, code: string) =>
  `${appUrl.replace(/\/$/, '')}/aluno/${code}`;
