import { FileTemplateEngine } from '@nestjs/mail';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const engine = new FileTemplateEngine({
  dir: fileURLToPath(new URL('../templates', import.meta.url)),
  layout: 'layout',
});

const url = 'https://app.example.com/link?token=abc';
const supportEmail = 'suporte@example.com';
const brandName = 'Studio Ana';

const render = async (name: string, context: object) =>
  (await engine.render(name, context, { locale: 'pt-BR' })).html.replace(/\s+/g, ' ');

const OWNER = ['verify-email', 'password-reset', 'contact-changed'];
const STUDENT = [
  'student-invite',
  'student-password-reset',
  'student-contact-changed',
];

describe('mail templates', () => {
  it.each(OWNER)('%s asks for no reply and names the support', async (name) => {
    const html = await render(name, { url, supportEmail, what: 'o e-mail' });

    expect(html).toContain('Não responda esta mensagem');
    expect(html).not.toContain('responda a esta');
    expect(html).toContain(`mailto:${supportEmail}`);
  });

  it.each(OWNER)('%s leaves the support out when unset', async (name) => {
    const html = await render(name, { url, supportEmail: '', what: 'o e-mail' });

    expect(html).not.toContain('mailto:');
  });

  it.each(STUDENT)('%s speaks for the personal only', async (name) => {
    const html = await render(name, {
      url,
      brandName,
      supportEmail,
      what: 'o e-mail',
    });

    expect(html).toContain('Não responda esta mensagem');
    expect(html).toContain('fale com seu personal');
    expect(html).not.toContain('Premium Fit');
    expect(html).not.toContain(supportEmail);
  });
});
