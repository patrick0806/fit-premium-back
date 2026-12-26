export interface Failure {
  type: string;
  /** Of the database or of the network, such as `23514` or `ECONNREFUSED`. */
  code?: string;
  stack: string[];
  cause?: Failure;
}

const CODE = /^[A-Z0-9_]{1,40}$/;
const FRAME = /^\s+at .*(:\d+:\d+\)?|\(native\)|<anonymous>\)?)$/;

/**
 * What locates a failure without what it carried. The message is left out
 * entirely, including from the stack, where it comes before the frames and may
 * take several lines.
 */
export function describeFailure(error: unknown, depth = 3): Failure {
  if (!(error instanceof Error)) {
    return { type: typeof error, stack: [] };
  }
  const { code, cause } = error as Error & { code?: unknown };
  const stack = error.stack ?? '';
  const at = error.message ? stack.indexOf(error.message) : -1;
  return {
    type: error.constructor.name,
    ...(typeof code === 'string' && CODE.test(code) && { code }),
    stack: stack
      .slice(at < 0 ? 0 : at + error.message.length)
      .split('\n')
      .filter((line) => FRAME.test(line))
      .map((line) => line.trim()),
    ...(cause !== undefined &&
      depth > 0 && { cause: describeFailure(cause, depth - 1) }),
  };
}
