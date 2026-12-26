import { ConsoleLogger } from '@nestjs/common';

import { maskPersonalData } from './maskPersonalData';

const masked = (parts: unknown[]) => parts.map(maskPersonalData);

/** The logger of the application: nothing is written without being masked. */
export class MaskingLogger extends ConsoleLogger {
  override log(message: unknown, ...rest: unknown[]) {
    super.log(maskPersonalData(message), ...masked(rest));
  }

  override error(message: unknown, ...rest: unknown[]) {
    super.error(maskPersonalData(message), ...masked(rest));
  }

  override warn(message: unknown, ...rest: unknown[]) {
    super.warn(maskPersonalData(message), ...masked(rest));
  }

  override debug(message: unknown, ...rest: unknown[]) {
    super.debug(maskPersonalData(message), ...masked(rest));
  }

  override verbose(message: unknown, ...rest: unknown[]) {
    super.verbose(maskPersonalData(message), ...masked(rest));
  }

  override fatal(message: unknown, ...rest: unknown[]) {
    super.fatal(maskPersonalData(message), ...masked(rest));
  }
}
