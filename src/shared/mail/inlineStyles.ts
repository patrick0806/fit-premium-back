/**
 * Many mail readers drop `<style>`, so every look is written on the element.
 * Templates keep naming a class; this is the single place that says how it looks.
 */
const FONT = 'font-family:Inter,Arial,Helvetica,sans-serif';
const PRIMARY_TEXT = '#783200';
const NEUTRAL = '#18181b';

const STYLES: Record<string, string> = {
  'email-body': 'width:100%;border-spacing:0;background:#fafafa',
  'email-shell':
    'width:100%;max-width:640px;margin:0 auto;border-collapse:collapse',
  'email-header': 'padding:32px 24px 24px;text-align:center',
  'brand-logo':
    'display:block;margin:0 auto 12px;border:0;max-width:100%;height:auto',
  brand: `color:${NEUTRAL};${FONT};font-size:22px;font-weight:700;overflow-wrap:anywhere`,
  'email-main': 'padding:0 16px 32px',
  // `separate`: a collapsed table ignores the radius.
  'email-card':
    'width:100%;border-collapse:separate;border-spacing:0;border:1px solid #e4e4e7;border-radius:16px;background:#ffffff',
  'email-content': `padding:40px;${FONT};overflow-wrap:anywhere;word-break:break-word`,
  eyebrow: `margin:0 0 12px;color:${PRIMARY_TEXT};font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase`,
  title: `margin:0;color:${NEUTRAL};${FONT};font-size:30px;line-height:1.2`,
  lead: 'margin:18px 0 0;color:#52525b;font-size:16px;line-height:1.65',
  text: 'margin:20px 0 0;color:#52525b;font-size:14px;line-height:1.65',
  'button-wrap': 'padding:28px 0 4px;text-align:center',
  button: `display:inline-block;padding:15px 22px;border-radius:8px;background:#f97316;color:${NEUTRAL};font-size:14px;font-weight:700;text-decoration:none`,
  'email-footer': `padding:0 24px 36px;color:#52525b;${FONT};font-size:12px;line-height:1.7;text-align:center;overflow-wrap:anywhere`,
  link: `color:${PRIMARY_TEXT}`,
};

/** Mail sent in the name of a personal: no product colors. */
const BRANDED: Record<string, string> = {
  eyebrow: STYLES.eyebrow.replace(PRIMARY_TEXT, NEUTRAL),
  button: STYLES.button
    .replace('background:#f97316', `background:${NEUTRAL}`)
    .replace(`color:${NEUTRAL};font-size`, 'color:#ffffff;font-size'),
  link: `color:${NEUTRAL}`,
};

/** Only tags of our templates are touched: values are escaped, never markup. */
export function inlineStyles(html: string, branded: boolean): string {
  return html.replace(
    /(<[a-z][^<>]*?\s)class="([\w-]+)"/g,
    (tag, open, name) => {
      const style = (branded && BRANDED[name]) || STYLES[name];
      return style ? `${open}class="${name}" style="${style}"` : tag;
    },
  );
}
