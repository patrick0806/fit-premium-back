/** Without the query string, which can carry what the person searched for. */
export const pathOf = (url: string) => url.split('?')[0];
