import rules from '../../content/quote-language-rules.json';
const archaic = new RegExp(`\\b(?:${rules.archaicForms.join('|')})\\b`, 'i');
// The word list screens archaic forms only. Historical syntax needs separate review.
export const readableQuotation = (text: string) => !archaic.test(text);
