// Keep API tokens and backup passphrases out of login autofill while masking their values.
export function secretFieldProps() {
  return {
    className: 'writing-secret',
    type: globalThis.CSS?.supports('-webkit-text-security', 'disc') ? 'text' : 'password',
    autoComplete: 'off', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false,
  } as const;
}
