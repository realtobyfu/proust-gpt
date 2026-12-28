import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import styled from 'styled-components';
import LanguageSwitcher from '../components/LanguageSwitcher';
import PageHeader from '../components/PageHeader';
import { readUrl } from '../api/types';
import { useLanguage } from '../contexts/LanguageContext';
import { displayName } from '../utils/frenchNames';
import manifest from 'virtual:demo-manifest';
import { isFrenchOnly, searchPassages } from './api';
import type { SearchResults } from './searchWorker';
import type { SearchLanguage } from './search';

const RESULTS_STEP = 10;

const PageContainer = styled.div`
  background-color: #f7f4f0;
  min-height: 100vh;
  color: #333;
  font-family: 'Georgia', serif;
`;

const Content = styled.main`
  max-width: 720px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 4rem;

  @media (max-width: 768px) {
    padding: 1.5rem 1rem 3rem;
  }
`;

const Title = styled.h1`
  font-family: 'Belgrano', serif;
  font-size: 2rem;
  font-weight: 400;
  margin: 0 0 0.5rem;
`;

const Note = styled.p`
  font-size: 1rem;
  line-height: 1.6;
  color: #5f5648;
  margin: 0 0 1.25rem;
`;

const SearchRow = styled.form`
  display: flex;
  gap: 0.5rem;
`;

const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  padding: 0.8rem 1.1rem;
  border: 1px solid #a89888;
  border-radius: 24px;
  background: #fff;
  color: #333;
  font-family: 'Georgia', serif;
  font-size: 1rem;

  &::placeholder {
    color: #6e6459;
    font-style: italic;
  }
`;

const SubmitButton = styled.button`
  border: none;
  border-radius: 24px;
  padding: 0 1.3rem;
  background: #8b4513;
  color: #fff;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.95rem;
  cursor: pointer;

  &:hover {
    background: #6b3410;
  }
`;

const LanguageChoice = styled.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  border: none;
  margin: 0.75rem 0 0;
  padding: 0 0 0 0.3rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.88rem;
  color: #5f5648;

  legend {
    float: left;
    padding: 0.25rem 0;
  }

  label {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0;
    cursor: pointer;
  }

  input {
    accent-color: #8b4513;
  }
`;

const Topics = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 0.75rem;
`;

const Topic = styled(Link)`
  border: 1px solid #c4a882;
  border-radius: 10px;
  padding: 0.55rem 0.9rem;
  background: rgba(58, 48, 40, 0.04);
  color: #3a3028;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.92rem;

  &:hover {
    background: #f1ede9;
    border-color: #8b4513;
  }
`;

const Status = styled.p`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #6e6459;
  margin: 1.75rem 0 0.75rem;
`;

const TextButton = styled.button`
  background: none;
  border: none;
  padding: 0.3rem 0;
  font: inherit;
  color: #8b4513;
  text-decoration: underline;
  cursor: pointer;
`;

const Results = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
`;

const Result = styled.li`
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid #e0d8cf;
  border-radius: 10px;
  padding: 1.1rem 1.4rem;
  margin-bottom: 0.75rem;

  @media (max-width: 768px) {
    padding: 1rem;
  }
`;

const Source = styled.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #8b4513;
`;

const Excerpt = styled.p`
  font-size: 1.02rem;
  line-height: 1.8;
  margin: 0.4rem 0 0.6rem;

  mark {
    background: rgba(139, 69, 19, 0.14);
    color: inherit;
    border-radius: 2px;
    padding: 0 0.1em;
  }
`;

const ReadLink = styled(Link)`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.88rem;
  color: #8b4513;
  text-decoration: underline;
`;

type SearchState =
  | { status: 'idle' }
  | { status: 'loading'; loaded: number; total: number }
  | { status: 'done'; hits: SearchResults['hits']; total: number | null }
  | { status: 'failed' };

const bookNames = new Map(manifest.volumes.map(v => [v.volume, v.name]));

/**
 * Explore, without a server: finds passages by their words and shows them.
 * Nothing on this page is written by a language model.
 */
const SearchPage: React.FC = () => {
  const { t } = useTranslation();
  const { language, textLanguage } = useLanguage();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const chosen = params.get('in');
  const lang: SearchLanguage = chosen === 'en' || chosen === 'fr' ? chosen : language === 'fr' ? 'fr' : 'en';
  const other: SearchLanguage = lang === 'fr' ? 'en' : 'fr';

  const [input, setInput] = useState(query);
  // Kept with this place in the history, so that going back finds the same list.
  const kept = useLocation().state as { limit?: number; opened?: number } | null;
  const limit = kept?.limit ?? RESULTS_STEP;
  const reopenAt = useRef(kept?.opened);
  const focusFrom = useRef<number | null>(null);
  const resultsRef = useRef<HTMLOListElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SearchState>({ status: 'idle' });

  useEffect(() => {
    setInput(query);
  }, [query]);

  // Back from the reader: return to the passage that was opened. After "show
  // more": move the focus to the first new one, since the button was replaced.
  useEffect(() => {
    if (state.status !== 'done') return;
    const links = resultsRef.current?.querySelectorAll('a');
    if (reopenAt.current != null) {
      const link = links?.[state.hits.findIndex(h => h.index === reopenAt.current)];
      reopenAt.current = undefined;
      link?.focus({ preventScroll: true });
      link?.parentElement?.scrollIntoView({ block: 'center' });
    } else if (focusFrom.current != null && state.hits.length > focusFrom.current && limit > focusFrom.current) {
      links?.[focusFrom.current]?.focus({ preventScroll: true });
      focusFrom.current = null;
    }
  }, [state, limit]);

  useEffect(() => {
    if (!query.trim()) {
      setState({ status: 'idle' });
      return;
    }
    let stale = false;
    // One more than shown, to know whether there are more.
    searchPassages(query, lang, limit + 1, (loaded, total) => {
      if (!stale) setState({ status: 'loading', loaded, total });
    })
      .then(({ hits, total }) => { if (!stale) setState({ status: 'done', hits, total }); })
      .catch(err => {
        console.error(err);
        if (!stale) setState({ status: 'failed' });
      });
    return () => { stale = true; };
  }, [query, lang, limit, attempt]);

  const search = (q: string, inLang: SearchLanguage) => {
    const next: Record<string, string> = {};
    if (q.trim()) next.q = q.trim();
    if (inLang !== language) next.in = inLang;
    setParams(next);
  };

  const topics = t('search.topics', { lng: lang, returnObjects: true }) as unknown as string[];
  const shownQuery = query.replace(/^[\s"“«]+|[\s"”»]+$/g, '');
  const languageName = (code: SearchLanguage) => t(code === 'fr' ? 'search.french' : 'search.english');

  return (
    <PageContainer>
      <PageHeader trail={[t('common.search')]}>
        <LanguageSwitcher />
        <Link to="/read">{t('common.read')}</Link>
        <Link to="/about">{t('common.about')}</Link>
      </PageHeader>

      <Content>
        <Title>{t('search.title')}</Title>
        <Note>{t('search.note')}</Note>

        <SearchRow
          role="search"
          onSubmit={e => {
            e.preventDefault();
            search(input, lang);
          }}
        >
          <SearchInput
            type="text"
            role="searchbox"
            enterKeyHint="search"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={t('search.placeholder')}
            aria-label={t('search.title')}
          />
          <SubmitButton type="submit">{t('common.search')}</SubmitButton>
        </SearchRow>

        <LanguageChoice>
          <legend>{t('search.searchIn')}</legend>
          {(['en', 'fr'] as const).map(code => (
            <label key={code}>
              <input
                type="radio"
                name="search-language"
                checked={lang === code}
                onChange={() => search(input, code)}
              />
              {languageName(code)}
            </label>
          ))}
        </LanguageChoice>

        {state.status === 'idle' && (
          <>
            <Status>{t('search.tryOne')}</Status>
            <Topics>
              {topics.map(topic => (
                <Topic
                  key={topic}
                  lang={lang}
                  to={`/search?${new URLSearchParams({ q: topic, ...(lang !== language && { in: lang }) })}`}
                >
                  {topic}
                </Topic>
              ))}
            </Topics>
          </>
        )}

        <div aria-live="polite">
          {state.status === 'loading' && (
            <Status>{t('search.loading', { loaded: state.loaded, total: state.total })}</Status>
          )}
          {state.status === 'failed' && (
            <Status>
              {t('search.failed')}{' '}
              <TextButton onClick={() => setAttempt(n => n + 1)}>{t('chat.retry')}</TextButton>
            </Status>
          )}
          {state.status === 'done' && state.hits.length > 0 && (
            <Status>
              {state.total === null
                ? t('search.closest', { count: Math.min(limit, state.hits.length), query: shownQuery })
                : t('search.inOrder', { count: state.total, query: shownQuery })}
            </Status>
          )}
          {state.status === 'done' && state.hits.length === 0 && (
            <Status>
              {t('search.nothing', { query: shownQuery })}{' '}
              <TextButton onClick={() => search(query, other)}>
                {t(other === 'fr' ? 'search.tryFrench' : 'search.tryEnglish')}
              </TextButton>
            </Status>
          )}
        </div>

        {state.status === 'done' && (
          <Results ref={resultsRef}>
            {state.hits.slice(0, limit).map(hit => (
              <Result key={hit.index}>
                <Source>
                  {t('common.vol')} {hit.volume}, {displayName(bookNames.get(hit.volume) ?? '', language)}
                  {' — '}
                  {displayName(hit.chapter, language)}
                </Source>
                <Excerpt lang={lang}>
                  {hit.segments.map((s, i) => (s.hit ? <mark key={i}>{s.text}</mark> : s.text))}
                </Excerpt>
                <ReadLink
                  // Found in the language the reader is not reading in: show both.
                  to={readUrl({ ...hit, passageIndex: hit.index })
                    + (lang !== textLanguage && !isFrenchOnly(hit.volume) ? '&both=1' : '')}
                  onClick={() => setParams(params, { replace: true, state: { limit, opened: hit.index } })}
                >
                  {t('passage.readInContext')}
                </ReadLink>
              </Result>
            ))}
          </Results>
        )}

        {state.status === 'done' && state.hits.length > limit && (
          <TextButton onClick={() => {
            focusFrom.current = limit;
            setParams(params, { replace: true, state: { limit: limit + RESULTS_STEP } });
          }}>{t('search.more')}</TextButton>
        )}

        {state.status === 'done' && (
          <Note style={{ marginTop: '1.5rem' }}>
            <Trans i18nKey="search.browse" components={[<ReadLink to="/read" />]} />
          </Note>
        )}
      </Content>
    </PageContainer>
  );
};

export default SearchPage;
