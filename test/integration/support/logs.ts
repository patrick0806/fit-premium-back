import { Logger, type LoggerService } from '@nestjs/common';
import { vi } from 'vitest';

/** Everything the application writes, from Nest and from the console. */
export function captureLogs() {
  const lines: string[] = [];
  const record = (...parts: unknown[]) => {
    lines.push(
      parts
        .map((p) => (p instanceof Error ? p.stack : JSON.stringify(p)))
        .join(' '),
    );
  };
  const capture: LoggerService = {
    log: record,
    error: record,
    warn: record,
    debug: record,
    verbose: record,
    fatal: record,
  };
  /** After the application is created, which sets its own logger. */
  const start = () => {
    Logger.overrideLogger(capture);
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation(record);
    }
  };
  return { lines, start };
}
