export interface ContactChanges {
  emailChanged: boolean;
  phoneChanged: boolean;
}

/** Names what changed, never the new value. */
export const changedContact = ({ emailChanged, phoneChanged }: ContactChanges) =>
  [emailChanged && 'o e-mail', phoneChanged && 'o telefone']
    .filter(Boolean)
    .join(' e ');
