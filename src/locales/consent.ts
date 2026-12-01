import type { Locale } from '../shared/locale';
import en from './en/consent.json' with { type: 'json' };
import hans from './zh-Hans/consent.json' with { type: 'json' };
import hant from './zh-Hant/consent.json' with { type: 'json' };
import ja from './ja/consent.json' with { type: 'json' };
import ko from './ko/consent.json' with { type: 'json' };
import fr from './fr/consent.json' with { type: 'json' };
import es from './es/consent.json' with { type: 'json' };
import de from './de/consent.json' with { type: 'json' };
import pt from './pt/consent.json' with { type: 'json' };
import it from './it/consent.json' with { type: 'json' };
import ru from './ru/consent.json' with { type: 'json' };
import ar from './ar/consent.json' with { type: 'json' };
import hi from './hi/consent.json' with { type: 'json' };
import id from './id/consent.json' with { type: 'json' };

export const consentCopy = { en, 'zh-Hans': hans, 'zh-Hant': hant, ja, ko, fr, es, de, pt, it, ru, ar, hi, id } satisfies Record<Locale, typeof en>;
