import {
  FileTemplateEngine,
  type MailTemplateEngine,
  type MailTemplateRenderOptions,
} from '@nestjs/mail';
import { fileURLToPath } from 'node:url';
import { inlineStyles } from './inlineStyles';

/** The templates of this folder, in the shared layout, with inline styles. */
export class InlinedTemplateEngine implements MailTemplateEngine {
  private readonly files = new FileTemplateEngine({
    dir: fileURLToPath(new URL('./templates', import.meta.url)),
    layout: 'layout',
  });

  async render(
    template: string,
    context: object,
    options: MailTemplateRenderOptions,
  ) {
    const output = await this.files.render(template, context, options);
    const html = typeof output === 'string' ? output : output.html;
    return { html: inlineStyles(html, 'brandName' in context) };
  }
}
