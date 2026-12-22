import { AnimatedDetails } from './AnimatedDetails';
import { localeDirection, type Locale } from '../shared/locale';
import { copy } from './i18n';
import { aboutCopy as t } from './aboutCopy';
import audioSources from '../../content/audio-sources.json';
import wordSources from '../../public/ipa/SOURCES.json';
import dailyQuotes from '../../content/daily-quotes-metadata.json';
import credits from '../../content/about-credits.json';
import packages from '../../content/about-packages.json';
const ipaSounds = __LINGFERN_IPA_SOUND_SOURCES__;
const { lessons, lessonCount, examples, sounds, languages } = __LINGFERN_AUDIO_CREDITS__;
const englishExamples = wordSources.map(item => ({ ...item, label: item.word, changes: item.playback?.changes ?? item.changes }));
const lessonRecordings = audioSources.map(item => ({ label: item.transcript && item.transcript.length <= 40 ? item.transcript : item.title, source: item.source, author: item.author, license: item.license!, changes: item.changes, licenseUrl: item.licenseUrl! }));
const ipaSoundRecordings = ipaSounds.map(item => ({ label: item.ipa.join(' · '), source: item.source, author: item.author, license: item.license, changes: item.changes, licenseUrl: item.licenseUrl }));

function CreditList({ items }: { items: { label: string; source: string; author: string; license: string; changes: string; licenseUrl: string }[] }) {
  return <ul>{items.map(item => <li key={item.source}><a href={item.source} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{item.label} ↗</a><span>{item.author} · <a href={item.licenseUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{item.license}</a></span><span>{item.changes}</span></li>)}</ul>;
}

function noticePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

function projectRows(projects: { name: string; license: string; url: string; role: string; notice?: string }[]) {
  return projects.map(({ name, license, url, role, notice }) => <li key={name}>
    <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{name} ↗</a>
    <span>{license} · {role}</span>
    {notice && <a href={noticePath(notice)} aria-label={`${name}: ${t.sourceNotice}`}>{t.sourceNotice}</a>}
  </li>);
}

export function About({ locale }: { locale: Locale }) {
  return <section className="about-page" lang="en" dir="ltr">
    <a className="about-back back-button" href="/settings" lang={locale} dir={localeDirection(locale)} aria-label={copy[locale].settings}><span dir="ltr" aria-hidden="true">←</span></a>
    <h1>{t.title}</h1>
    <div className="about-logo" role="img" aria-label="Lingfern">
      <span className="brand-symbol" aria-hidden="true"/>
    </div>
    <div className="about-intro">
      <section>
        <h2>Lingfern</h2>
        <p><a href="/today">{t.today}</a> · {t.practice}</p>
        <p><a href="/library">{t.library}</a> · {t.references}</p>
        <p><a href="/writing">{t.writing}</a> · {t.documents}</p>
      </section>
      <section>
        <h2>{t.data}</h2>
        <p>{t.storage}</p>
        <p>{t.connections}</p>
      </section>
    </div>
    <div className="about-credits">
      <p className="about-copyright">© Euan Lin</p>
      <p className="about-project-terms">
        <a href="https://github.com/euanylin/lingfern" aria-label={t.source} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t.source} ↗</a>
        <a href="/licenses/lingfern/LICENSE">{t.projectCode}</a>
        <a href="/licenses/lingfern/CC-BY-4.0.txt">{t.projectText}</a>
        <a href="/licenses/lingfern/NOTICE">{t.projectNotice}</a>
        <a href="/licenses/lingfern/BRAND.md">{t.brandTerms}</a>
      </p>
      <section>
        <h2>{t.openSource}</h2>
        <ul className="about-projects">{projectRows(credits.software)}</ul>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.embedded} ({credits.embedded.length})</summary>
          <ul>{projectRows(credits.embedded)}</ul>
        </AnimatedDetails>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.syntaxProjects} ({credits.syntax.length})</summary>
          <p>{t.analysis}</p>
          <ul>{projectRows(credits.syntax)}</ul>
        </AnimatedDetails>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.indirect} ({packages.length})</summary>
          <p>{t.packageSources}</p>
          <ul className="about-packages">{packages.map(({ name, url, notices }) => <li key={name}>
            <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{name} ↗</a>
            {notices.map(({ license, notice }, index) => <a key={notice} href={noticePath(notice)}
              aria-label={`${name}: ${license}${notices.length > 1 ? ' (' + (index + 1) + ')' : ''}`}>{license}</a>)}
          </li>)}</ul>
        </AnimatedDetails>
        <AnimatedDetails className="about-credit-details"><summary>{t.buildTools} ({credits.development.length})</summary><ul>{projectRows(credits.development)}</ul></AnimatedDetails>
        <a href="/THIRD_PARTY_NOTICES.md">{t.licences} ↗</a>
      </section>
      <section>
        <h2>{t.contentSources}</h2>
        <p><a href="https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open English WordNet ↗</a> · <a href="/dictionary/oewn-2025/README.md">{t.dictionaryAdaptation}</a> · <a href="/dictionary/oewn-2025/LICENSE.md">CC BY 4.0</a> · <a href="/dictionary/oewn-2025/WNDB_License.txt">Princeton WordNet licence</a>. {t.dictionaryUse}</p>
        <p>{t.usage} · {t.usageTerms} <a href="/grammar/README.md">{t.usageNotes}</a></p>
        <p>{t.ipaClassification} · <a href={credits.ipaClassification.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{credits.ipaClassification.name} ↗</a> · <a href={credits.ipaClassification.licenseUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{credits.ipaClassification.license} ↗</a>. {credits.ipaClassification.copyright} {t.ipaAdaptation} <a href="/ipa/README.md">{t.ipaGuide}</a> · <a href="/ipa/CC-BY-SA-3.0.txt">CC BY-SA 3.0</a> · <a href="/ipa/CC-BY-SA-4.0.txt">CC BY-SA 4.0</a></p>
        <p>{t.ipaFont} <a href="/licenses/fern-phonetic/OFL.txt">{t.ipaFontLicence}</a></p>
        <p>{t.treeFont} <a href="https://dejavu-fonts.github.io/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">DejaVu Sans Bold ↗</a>. <a href="/licenses/fern-tree/LICENSE">{t.treeFontLicence}</a></p>
        <p><a href="/licenses/applied-linguistics-research-skill-pack/README.md">{t.researchPack}</a> · {t.researchTerms}</p>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.corpora} ({credits.corpora.length})</summary>
          <p>{t.corpusNotice}</p>
          <ul>{credits.corpora.map(({ name, terms, url }) => <li key={name}><a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{name} ↗</a><span>{terms}</span></li>)}</ul>
          <p><a href="/corpus/gutenberg-license.txt">{t.gutenbergTerms}</a> · <a href="/corpus/VOA-LICENSE.txt">{t.voaTerms}</a> · <a href="/corpus/open-reading-NOTICE.md">{t.openReading}</a> · <a href="/corpus/open-reading-CC-BY-4.0.txt">CC BY 4.0</a> · <a href="/corpus/reading-expansion-NOTICE.md">{t.readingExpansion}</a> · <a href="/corpus/librispeech-NOTICE.md">{t.libriSpeech}</a></p>
        </AnimatedDetails>
        <AnimatedDetails className="about-credit-details"><summary>{t.quotes} ({dailyQuotes.quoteCount})</summary><ul><li><a href={dailyQuotes.source.url} target="_blank" rel="noopener noreferrer">{dailyQuotes.source.title} ↗</a><span>{dailyQuotes.source.license}</span></li></ul><p><a href="/daily-quotes/README.md">{t.reuseNotes} ↗</a> · <a href="/daily-quotes/CC-BY-SA-4.0.txt">CC BY-SA 4.0</a></p></AnimatedDetails>
        <h3>{t.audioSources}</h3>
        <p>{t.audioNotice}</p>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.originalRecordings} ({lessonCount})</summary>
          <p>{t.lessonCatalogues}</p>
          <ul>{lessons.map(item => <li key={item.path}><a href={item.path}>{item.label} · {item.count}</a></li>)}</ul>
          <CreditList items={lessonRecordings}/>
        </AnimatedDetails>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.ipaSounds} ({ipaSoundRecordings.length})</summary>
          <p><a href="/ipa/PHONEME_SOURCES.json">{t.fileCredits}</a></p>
          <CreditList items={ipaSoundRecordings}/>
        </AnimatedDetails>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.englishExamples} ({englishExamples.length})</summary>
          <p><a href="/ipa/SOURCES.json">{t.fileCredits}</a></p>
          <CreditList items={englishExamples}/>
        </AnimatedDetails>
        <AnimatedDetails className="about-credit-details">
          <summary>{t.ipaLanguageRecordings} ({examples + sounds})</summary>
          <p>{t.languageBreakdown(examples, languages, sounds)}</p>
          <p><a href="/ipa/LANGUAGE_SOURCES.json">{t.fileCredits}</a></p>
        </AnimatedDetails>
      </section>
    </div>
    <ul className="about-links">
      <li><a href="https://rinuan.org/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><span className="about-link-label"><span className="about-brand-icon about-book-icon" aria-hidden="true"/>{t.blog}</span><span>rinuan.org</span><span className="about-link-arrow" aria-hidden="true">↗</span></a></li>
      <li><a href="mailto:euan@rinuan.org"><span className="about-link-label"><span className="about-brand-icon about-mail-icon" aria-hidden="true"/>{t.email}</span><span>euan@rinuan.org</span><span className="about-link-arrow" aria-hidden="true">↗</span></a></li>
      <li><a href="https://github.com/euanylin" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><span className="about-link-label"><span className="about-brand-icon about-github-icon" aria-hidden="true"/>GitHub</span><span>github.com/euanylin</span><span className="about-link-arrow" aria-hidden="true">↗</span></a></li>
    </ul>
  </section>;
}
