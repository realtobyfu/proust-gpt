import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import styled from 'styled-components';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../contexts/LanguageContext';
import { useReadingProgress } from '../hooks/useReadingProgress';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { formatPassageText } from '../utils/formatPassageText';
import { Bookmark, bookmarkMatches } from '../types';
import { readApi } from '@read-api';
import { ChapterNav, ChapterPage, PASSAGES_PER_PAGE, ReadPassage } from '../api/types';
import { IS_DEMO } from '../demo/flag';

const Container = styled.div<{ $wide?: boolean }>`
  max-width: ${props => props.$wide ? '1120px' : '780px'};
  margin: 0 auto;
  padding: 1.5rem 1rem 2rem;
  position: relative;
`;

const ChapterTitle = styled.h2`
  font-family: 'Belgrano', serif;
  font-size: 1.6rem;
  color: #333;
  margin: 1rem 0 0.5rem;
  font-weight: 400;
`;

const VolumeName = styled.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #8b4513;
`;

const ProgressBarContainer = styled.div`
  position: sticky;
  top: 0;
  z-index: 10;
  background: #f7f4f0;
  padding: 0;
`;

const ReadingBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 0.3rem 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`;

const ProgressTrack = styled.div`
  height: 3px;
  background: #e0d8cf;
`;

const ProgressFill = styled.div<{ $percent: number }>`
  height: 100%;
  width: ${props => props.$percent}%;
  background: #8b4513;
  transition: width 0.15s ease;
`;

const PassageBlock = styled.div`
  position: relative;
  margin-bottom: 0.6rem;

  &:hover .passage-actions,
  &:focus-within .passage-actions {
    opacity: 1;
  }
`;

const PassageSpan = styled.span<{ $highlighted: boolean }>`
  background: ${props => props.$highlighted ? 'rgba(139, 69, 19, 0.12)' : 'transparent'};
  transition: background 0.8s ease;
`;

const PassageText = styled.p`
  font-family: 'Georgia', serif;
  font-size: 1.15rem;
  line-height: 1.95;
  color: #333;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`;

const ParagraphNumber = styled.span`
  position: absolute;
  left: -2.5rem;
  top: 0.55rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.65rem;
  color: #a89888;
  user-select: none;

  @media (max-width: 768px) {
    display: none;
  }
`;

const PassageActions = styled.div`
  position: absolute;
  left: calc(100% + 0.5rem);
  top: 0.3rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  opacity: 0;
  transition: opacity 0.15s ease;
  white-space: nowrap;

  @media (max-width: 960px) {
    opacity: 1;
    position: static;
    flex-direction: row;
    justify-content: flex-end;
    margin-top: 0.25rem;
  }
`;

const ActionButton = styled.button<{ $active?: boolean }>`
  background: none;
  border: none;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.75rem;
  color: ${props => props.$active ? '#8b4513' : '#6e6459'};
  cursor: pointer;
  padding: 0.2rem 0.4rem;
  border-radius: 3px;
  transition: color 0.15s ease;

  &:hover {
    color: #8b4513;
    background: rgba(139, 69, 19, 0.06);
  }
`;

const HeaderRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  position: relative;
`;

const PageInfo = styled.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`;

const PageNav = styled.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  max-width: 780px;
  margin: 0 auto;
  padding: 0.75rem 1rem 3rem;
`;

const PageNavButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: rgba(139, 69, 19, 0.06);
  border: 1px solid #d4ccc3;
  border-radius: 20px;
  padding: 0.55rem 1.1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #8b4513;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover:not(:disabled) {
    background: rgba(139, 69, 19, 0.12);
  }

  &:disabled {
    color: #c4b8a8;
    border-color: #e8e2da;
    background: none;
    cursor: default;
  }
`;

const PageNavInfo = styled.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  white-space: nowrap;

  @media (max-width: 600px) {
    display: none; /* the bar at the top says it already */
  }
`;

const BackButton = styled.button`
  position: absolute;
  right: calc(100% + 1rem);
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: none;
  border: none;
  padding: 0.2rem 0;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s ease;

  &:hover {
    color: #8b4513;
  }

  @media (max-width: 1024px) {
    position: static;
    transform: none;
  }
`;

const LoadingState = styled.div`
  text-align: center;
  padding: 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #6e6459;
`;

interface ReadingViewProps {
  volume: number;
  chapter: string;
  page: number;
  onNavigateToToc: () => void;
  /** Navigate to a chapter/page via react-router (I6). */
  onNavigate: (volume: number, chapter: string, page?: number, replace?: boolean) => void;
  highlightPassageIndex?: number;
  /** Opened with both languages, whatever the reader's own setting is. */
  showBoth?: boolean;
}

const UnavailableNote = styled.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  font-style: italic;
  display: block;
  margin-top: 0.25rem;
`;

const BilingualToggle = styled.button<{ $active: boolean }>`
  background: none;
  border: 1px solid ${props => props.$active ? '#8b4513' : '#d4ccc3'};
  border-radius: 4px;
  padding: 0.3rem 0.6rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: ${props => props.$active ? '#8b4513' : '#6e6459'};
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    color: #8b4513;
    border-color: #8b4513;
  }
`;

const BilingualRow = styled.div`
  display: flex;
  gap: 2rem;

  @media (max-width: 768px) {
    flex-direction: column;
    gap: 0;
  }
`;

const BilingualColumn = styled.div<{ $secondary?: boolean }>`
  flex: ${props => props.$secondary ? '0 0 43%' : '1'};
  min-width: 0;

  ${props => props.$secondary && `
    border-left: 1px solid #e8e2da;
    padding-left: 2rem;

    @media (max-width: 768px) {
      border-left: none;
      padding-left: 0;
      border-top: 1px solid #e8e2da;
      padding-top: 0.25rem;
    }
  `}
`;

const SecondaryPassageText = styled.p`
  font-family: 'Georgia', serif;
  font-size: 1.08rem;
  line-height: 1.9;
  color: #5f5648;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`;

/** The French was asked for and this passage has none. */
const lacksFrench = (p: ReadPassage) => p.text_unavailable || p.text_fr === null || p.text_fr === '';

const ReadingView: React.FC<ReadingViewProps> = ({ volume, chapter, page, onNavigateToToc, onNavigate, highlightPassageIndex, showBoth }) => {
  const { t } = useTranslation();
  const { textLanguage } = useLanguage();
  const navigate = useNavigate();
  const { key: visit } = useLocation();
  const { setPageProgress } = useReadingProgress();
  const [bookmarks, setBookmarks] = useLocalStorage<Bookmark[]>('proust-bookmarks', []);

  const [savedBilingual, saveBilingual] = useLocalStorage<boolean>('proust-bilingual', false);
  // Until the reader touches the switch, a link that asked for both languages wins.
  const [bothForNow, setBothForNow] = useState(showBoth ?? false);
  const bilingualPreferred = bothForNow || savedBilingual;
  const setBilingual = (on: boolean) => {
    setBothForNow(false);
    saveBilingual(on);
  };
  // What is on screen. It stays there while another language loads, so the
  // reader's place on the page can be kept.
  const [shown, setShown] = useState<{ page: ChapterPage; bilingual: boolean; lang: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Highlight-on-arrival state (I6 — replaces direct DOM style mutation).
  const [highlightActive, setHighlightActive] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLSpanElement | null>(null);
  const shownPlaceRef = useRef('');
  const keepPassageRef = useRef<number | null>(null);

  const frenchOnly = shown?.page.french_only ?? false;
  const bilingual = !frenchOnly && (shown?.bilingual ?? bilingualPreferred);
  const shownLanguage = frenchOnly ? 'fr' : shown?.lang ?? textLanguage;
  // A few rows have text in one language only: skip those with nothing to show.
  const passages = useMemo(
    () => (shown?.page.passages ?? []).filter(p => p.text.trim() || (shown?.bilingual && p.text_fr)),
    [shown],
  );
  const prevChapter = shown?.page.prev_chapter ?? null;
  const nextChapter = shown?.page.next_chapter ?? null;
  const totalPages = Math.max(1, Math.ceil((shown?.page.total_in_chapter ?? 0) / PASSAGES_PER_PAGE));
  const isFirstPage = page === 0;
  const isLastPage = page >= totalPages - 1;

  /** The passage at the top of the window. */
  const passageAtTop = (): number | null => {
    const blocks = containerRef.current?.querySelectorAll<HTMLElement>('[data-passage-indices]') ?? [];
    for (const block of blocks) {
      if (block.getBoundingClientRect().bottom > 60) {
        return parseInt(block.dataset.passageIndices!, 10);
      }
    }
    return null;
  };

  // Load the page of text when the place or the language changes
  useEffect(() => {
    let stale = false;
    const place = JSON.stringify([volume, chapter, page]);
    const samePlace = shownPlaceRef.current === place;
    const lang = bilingualPreferred ? 'both' : textLanguage === 'fr' ? 'fr' : 'en';
    setFailed(false);
    if (!samePlace) {
      setShown(null);
      if (highlightPassageIndex == null) window.scrollTo(0, 0);
    }
    readApi.getChapter(volume, chapter, page, lang)
      .then(data => {
        if (stale) return;
        keepPassageRef.current = samePlace && window.scrollY > 0 ? passageAtTop() : null;
        shownPlaceRef.current = place;
        setShown({ page: data, bilingual: bilingualPreferred, lang: textLanguage });
      })
      .catch(err => {
        console.error('Failed to load the chapter:', err);
        if (stale) return;
        shownPlaceRef.current = '';
        setShown(null);
        setFailed(true);
      });
    return () => { stale = true; };
    // The highlighted passage only decides where to scroll, not what to load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volume, chapter, page, textLanguage, bilingualPreferred, attempt]);

  // After a change of language, put the same passage back at the top
  useLayoutEffect(() => {
    const index = keepPassageRef.current;
    keepPassageRef.current = null;
    if (index == null) return;
    const block = [...(containerRef.current?.querySelectorAll<HTMLElement>('[data-passage-indices]') ?? [])]
      .find(el => el.dataset.passageIndices!.split(',').includes(String(index)));
    if (block) window.scrollBy(0, block.getBoundingClientRect().top - 40);
  }, [shown]);

  // Track reading progress — single atomic update per page load
  useEffect(() => {
    if (passages.length === 0) return;
    setPageProgress(volume, chapter, passages[0].index, page, shown!.page.passages.map(p => p.index));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passages]);

  // Merge consecutive chunks that belong to the same paragraph
  const mergedPassages = useMemo(() => {
    if (passages.length === 0) return [];

    const groups: ReadPassage[][] = [];
    let currentGroup: ReadPassage[] = [passages[0]];

    for (let i = 1; i < passages.length; i++) {
      const prev = currentGroup[currentGroup.length - 1];
      const curr = passages[i];
      const prevText = prev.text.trim();

      // Merge if consecutive indices and previous doesn't end with sentence-ending punctuation.
      // Passages without French stay apart, so the note about it sits next to the right one.
      if (
        lacksFrench(prev) === lacksFrench(curr) &&
        prev.index + 1 === curr.index &&
        !prevText.match(/[.!?…][\s"'\u201D\u2019»)]*$/)
      ) {
        currentGroup.push(curr);
      } else {
        groups.push(currentGroup);
        currentGroup = [curr];
      }
    }
    groups.push(currentGroup);

    return groups;
  }, [passages]);

  const highlightOnPage = highlightPassageIndex != null && passages.some(p => p.index === highlightPassageIndex);

  // Scroll to and briefly highlight the target passage (via state + CSS, I6).
  useEffect(() => {
    if (!highlightOnPage) {
      setHighlightActive(false);
      return;
    }
    const scrollTimer = setTimeout(() => {
      const target = highlightRef.current;
      if (target) {
        // Its first line a quarter of the way down: a passage can be taller than a phone.
        window.scrollTo({
          top: window.scrollY + target.getBoundingClientRect().top - window.innerHeight / 4,
          behavior: 'smooth',
        });
      }
      setHighlightActive(true);
    }, 100);
    const fadeTimer = setTimeout(() => setHighlightActive(false), 8000);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(fadeTimer);
    };
  }, [highlightOnPage, highlightPassageIndex, visit]);

  // An address with a page past the end of the chapter
  useEffect(() => {
    if (shown && page >= totalPages) onNavigate(volume, chapter, totalPages - 1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, page, totalPages]);

  const progressPercent = () => {
    if (totalPages <= 1) return 100;
    return Math.round(((page + 1) / totalPages) * 100);
  };

  const handleBookmark = (text: string, passage: ReadPassage) => {
    const target = { index: passage.index, text };
    setBookmarks(prev => {
      if (prev.some(b => bookmarkMatches(b, target))) {
        return prev.filter(b => !bookmarkMatches(b, target));
      }
      return [...prev, {
        id: Date.now().toString(),
        text,
        book: passage.book,
        chapter: passage.chapter,
        index: passage.index,
        savedAt: new Date().toISOString(),
      }];
    });
  };

  const isBookmarked = (text: string, index?: number) =>
    bookmarks.some(b => bookmarkMatches(b, { index, text }));

  const handleExplore = (text: string, passage: ReadPassage) => {
    const snippet = text.slice(0, 120);
    navigate('/chat', {
      state: {
        mode: 'explore_lost_time',
        prompt: `Tell me more about this passage from ${passage.book}, ${passage.chapter}: "${snippet}..."`,
      },
    });
  };

  const handlePageNav = (newPage: number) => {
    onNavigate(volume, chapter, newPage);
  };

  const handleChapterNav = (nav: ChapterNav | null) => {
    if (!nav) return;
    onNavigate(nav.volume, nav.chapter);
  };

  if (!shown) {
    return (
      <Container>
        {failed ? (
          <LoadingState role="alert">
            <p>{t('readPage.loadFailed')}</p>
            <PageNavButton onClick={() => setAttempt(n => n + 1)}>{t('chat.retry')}</PageNavButton>{' '}
            <PageNavButton onClick={onNavigateToToc}>{t('readPage.contents')}</PageNavButton>
          </LoadingState>
        ) : (
          <LoadingState role="status">{t('readPage.loadingChapter')}</LoadingState>
        )}
      </Container>
    );
  }

  /** A merged paragraph, passage by passage, so that one can be highlighted. */
  const renderText = (group: ReadPassage[], textOf: (p: ReadPassage) => string, isTarget: boolean) =>
    group.map(p => {
      const target = p.index === highlightPassageIndex;
      return (
        <PassageSpan
          key={p.index}
          ref={target && isTarget ? highlightRef : undefined}
          $highlighted={target && highlightActive}
        >
          {formatPassageText(textOf(p).trim())}{' '}
        </PassageSpan>
      );
    });

  const chapterName = shown.page.chapter_name;
  const chapterNameEn = shown.page.chapter_name_en;

  return (
    <>
      <ProgressBarContainer>
        <ProgressTrack>
          <ProgressFill $percent={progressPercent()} />
        </ProgressTrack>
        <ReadingBar>
          {frenchOnly ? <span>{t('readPage.frenchOnlyTag')}</span> : <BilingualToggle
            $active={bilingualPreferred}
            aria-pressed={bilingualPreferred}
            onClick={() => setBilingual(!bilingualPreferred)}
            title={bilingualPreferred ? t('readPage.bilingualHide') : t('readPage.bilingualShow')}
          >
            EN + FR
          </BilingualToggle>}
          {totalPages > 1 && <span>{page + 1} / {totalPages}</span>}
        </ReadingBar>
      </ProgressBarContainer>

      <Container ref={containerRef} $wide={bilingual}>
        <HeaderRow>
          <BackButton onClick={onNavigateToToc} aria-label={t('readPage.contents')}>&larr;{!bilingual && ` ${t('readPage.contents')}`}</BackButton>
          <VolumeName>{shown.page.volume_name}</VolumeName>
          {totalPages > 1 && <PageInfo>{t('readPage.pageOf', { current: page + 1, total: totalPages })}</PageInfo>}
        </HeaderRow>
        {page === 0 && (
          bilingual ? (
            <BilingualRow>
              <BilingualColumn>
                <ChapterTitle>{chapterName}</ChapterTitle>
              </BilingualColumn>
              <BilingualColumn $secondary>
                <ChapterTitle style={{ color: '#666' }}>{chapterNameEn || chapterName}</ChapterTitle>
              </BilingualColumn>
            </BilingualRow>
          ) : (
            <ChapterTitle>{chapterName}</ChapterTitle>
          )
        )}

        {frenchOnly && (page === 0 || textLanguage !== 'fr' || bilingualPreferred) && <UnavailableNote>{t('readPage.frenchOnly')}</UnavailableNote>}

        {mergedPassages.map((group, gi) => {
          const mergedText = group.map(p => p.text.trim()).join(' ');
          const firstPassage = group[0];

          return (
            <React.Fragment key={`group-${firstPassage.index}`}>
              <PassageBlock
                data-passage-indices={group.map(p => p.index).join(',')}
              >
                <ParagraphNumber aria-hidden="true">{gi + 1}</ParagraphNumber>
                {bilingual ? (() => {
                  const frText = group.map(p => (p.text_fr || '').trim()).filter(Boolean).join(' ');
                  return (
                    <BilingualRow>
                      <BilingualColumn>
                        {frText
                          ? <PassageText lang="fr">{renderText(group, p => p.text_fr || '', true)}</PassageText>
                          : <UnavailableNote>{t('passage.frenchUnavailable')}</UnavailableNote>
                        }
                      </BilingualColumn>
                      <BilingualColumn $secondary>
                        <SecondaryPassageText lang="en">{renderText(group, p => p.text, !frText)}</SecondaryPassageText>
                      </BilingualColumn>
                    </BilingualRow>
                  );
                })() : (
                  <>
                    {firstPassage.text_unavailable && (
                      <UnavailableNote>{t('passage.frenchUnavailableShowingEnglish')}</UnavailableNote>
                    )}
                    <PassageText lang={shownLanguage === 'fr' && !firstPassage.text_unavailable ? 'fr' : 'en'}>{renderText(group, p => p.text, true)}</PassageText>
                  </>
                )}
                <PassageActions className="passage-actions">
                  <ActionButton
                    $active={isBookmarked(mergedText, firstPassage.index)}
                    onClick={() => handleBookmark(mergedText, firstPassage)}
                    title={isBookmarked(mergedText, firstPassage.index) ? t('passage.bookmarkRemove') : t('passage.bookmarkAdd')}
                  >
                    {isBookmarked(mergedText, firstPassage.index) ? t('common.saved') : t('common.save')}
                  </ActionButton>
                  {!IS_DEMO && (
                    <ActionButton onClick={() => handleExplore(mergedText, firstPassage)} title={t('common.explore')}>
                      {t('common.explore')}
                    </ActionButton>
                  )}
                </PassageActions>
              </PassageBlock>
            </React.Fragment>
          );
        })}

        {passages.length === 0 && (
          <LoadingState>{t('readPage.noPassages')}</LoadingState>
        )}
      </Container>

      <PageNav aria-label={t('readPage.contents')}>
        <PageNavButton
          onClick={() => (isFirstPage ? handleChapterNav(prevChapter) : handlePageNav(page - 1))}
          disabled={isFirstPage && !prevChapter}
          aria-label={isFirstPage ? t('readPage.previousChapter') : t('readPage.previousPage')}
        >
          &#8249; {isFirstPage ? t('readPage.previousChapter') : t('readPage.previousPage')}
        </PageNavButton>
        {totalPages > 1 && (
          <PageNavInfo>{t('readPage.pageOf', { current: page + 1, total: totalPages })}</PageNavInfo>
        )}
        <PageNavButton
          onClick={() => (isLastPage ? handleChapterNav(nextChapter) : handlePageNav(page + 1))}
          disabled={isLastPage && !nextChapter}
          aria-label={isLastPage ? t('readPage.nextChapter') : t('readPage.nextPage')}
        >
          {isLastPage ? t('readPage.nextChapter') : t('readPage.nextPage')} &#8250;
        </PageNavButton>
      </PageNav>
    </>
  );
};

export default ReadingView;
