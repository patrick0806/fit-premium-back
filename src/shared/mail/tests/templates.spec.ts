import { describe, expect, it } from 'vitest';
import { InlinedTemplateEngine } from '../mailTemplateEngine';

const engine = new InlinedTemplateEngine();

const url = 'https://app.example.com/link?token=abc';
const supportEmail = 'suporte@example.com';
const brandName = 'Studio Ana';

const render = async (name: string, context: object) =>
  (await engine.render(name, context, { locale: 'pt-BR' })).html.replace(
    /\s+/g,
    ' ',
  );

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
    const html = await render(name, {
      url,
      supportEmail: '',
      what: 'o e-mail',
    });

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

describe('mail look', () => {
  const data = { url, brandName };

  it('writes the styles on the elements, neutral for a personal', async () => {
    const html = await render('student-invite', data);

    expect(html).toMatch(/class="button" style="[^"]*background:#18181b/);
    expect(html).toContain('border-collapse:separate');
  });

  it('uses the product color for its own messages', async () => {
    const html = await render('verify-email', { url, supportEmail });

    expect(html).toMatch(/class="button" style="[^"]*background:#f97316/);
  });

  it('shows the logo only when there is one', async () => {
    const logo = { width: 120, height: 40 };

    expect(await render('student-invite', { ...data, logo })).toContain(
      'src="cid:brand-logo"',
    );
    expect(await render('student-invite', data)).not.toContain('<img');
  });
});
