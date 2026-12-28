import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import styled from 'styled-components';
import { useTranslation } from 'react-i18next';
import TableOfContents from './components/TableOfContents';
import ReadingView from './components/ReadingView';
import BookmarkDropdown from './components/BookmarkDropdown';
import LanguageSwitcher from './components/LanguageSwitcher';
import PageHeader from './components/PageHeader';
import { useLanguage } from './contexts/LanguageContext';
import { useReadingProgress } from './hooks/useReadingProgress';
import { useLocalStorage } from './hooks/useLocalStorage';
import { Bookmark } from './types';
import { readApi } from '@read-api';
import { readUrl, Volume } from './api/types';
import { IS_DEMO } from './demo/flag';
import { displayName } from './utils/frenchNames';

const PageContainer = styled.div`
  font-family: 'Georgia', serif;
  background-color: #f7f4f0;
  min-height: 100vh;
  color: #333;
`;

const ChapterLink = styled.button`
  background: none;
  border: none;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 1rem;
  color: #8b4513;
  cursor: pointer;
  padding: 0;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
`;

const TocHeader = styled.div`
  max-width: 720px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 0;
`;

const Title = styled.h1`
  font-family: 'Belgrano', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #333;
  margin: 0 0 0.5rem;
`;

const Subtitle = styled.p`
  font-family: 'Georgia', serif;
  font-size: 1rem;
  color: #6e6459;
  margin: 0 0 1rem;
  line-height: 1.6;
`;

const ContinueBanner = styled.button`
  max-width: 360px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: rgba(139, 69, 19, 0.04);
  border: 1px solid #d4ccc3;
  border-radius: 8px;
  padding: 0.7rem 1rem;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.2s ease, background 0.2s ease;

  &:hover {
    background: rgba(139, 69, 19, 0.07);
    border-color: #b8a48e;
  }
`;

const ContinueIcon = styled.div`
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(139, 69, 19, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #8b4513;
  font-size: 0.75rem;
`;

const ContinueTextGroup = styled.div`
  flex: 1;
  min-width: 0;
`;

const ContinueTitle = styled.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #8b4513;
  font-weight: 600;
  margin-bottom: 0.15rem;
`;

const ContinueDetail = styled.div`
  font-family: 'Georgia', serif;
  font-size: 0.78rem;
  color: #6e6459;
`;

const LoadingContainer = styled.div`
  text-align: center;
  padding: 4rem 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  color: #6e6459;
`;

const BilingualTocNote = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  margin: 0 0 0.5rem;
  line-height: 1.5;
`;

const BilingualGlyph = styled.span`
  display: inline-flex;
  border: 1px solid #c4a882;
  border-radius: 4px;
  overflow: hidden;
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  flex-shrink: 0;

  span {
    padding: 0.1rem 0.3rem;
    color: #8b4513;
  }
  span + span {
    border-left: 1px solid #c4a882;
    color: #5f5648;
  }
`;

const ReadPage: React.FC = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [volumes, setVolumes] = useState<Volume[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const { lastPosition } = useReadingProgress();
  const [bookmarks] = useLocalStorage<Bookmark[]>('proust-bookmarks', []);

  // Read current view from URL params
  const currentVolume = searchParams.get('volume');
  const currentChapter = searchParams.get('chapter');
  const currentPage = Math.max(0, parseInt(searchParams.get('page') || '0', 10) || 0);
  const passageIndexParam = searchParams.get('passageIndex');
  const highlightPassageIndex = passageIndexParam != null ? parseInt(passageIndexParam, 10) : undefined;
  const isChapterView = currentVolume && currentChapter;

  // Fetch TOC (re-fetch when language changes to get translated names)
  useEffect(() => {
    let stale = false;
    setFailed(false);
    readApi.getToc(language)
      .then(data => { if (!stale) setVolumes(data); })
      .catch(err => {
        console.error('Failed to fetch TOC:', err);
        if (!stale) setFailed(true);
      })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [language]);

  const handleSelectChapter = useCallback((volume: number, chapter: string) => {
    setSearchParams({ volume: volume.toString(), chapter });
  }, [setSearchParams]);

  // Chapter/page navigation from within the reader (I6 — via react-router,
  // replacing the previous window.history.pushState + synthetic PopStateEvent).
  const handleReaderNavigate = useCallback((volume: number, chapter: string, pageNum?: number, replace = false) => {
    const params: Record<string, string> = {
      volume: volume.toString(),
      chapter,
    };
    if (pageNum && pageNum > 0) params.page = pageNum.toString();
    setSearchParams(params, { replace });
  }, [setSearchParams]);

  const handleBackToToc = useCallback(() => {
    setSearchParams({});
  }, [setSearchParams]);

  const handleContinueReading = () => {
    if (lastPosition) {
      const params: Record<string, string> = {
        volume: lastPosition.volume.toString(),
        chapter: lastPosition.chapter,
      };
      if (lastPosition.page && lastPosition.page > 0) {
        params.page = lastPosition.page.toString();
      }
      setSearchParams(params);
    }
  };

  const handleNavigateToBookmark = useCallback(async (bookmark: Bookmark) => {
    if (bookmark.index == null) return;
    try {
      navigate(readUrl(await readApi.locate(bookmark.index)));
    } catch (err) {
      console.error('Failed to locate passage:', err);
    }
  }, [navigate]);

  // Find volume name for breadcrumb
  const getVolumeName = () => {
    if (!currentVolume) return '';
    const vol = volumes.find(v => v.volume === Number(currentVolume));
    return vol?.volume_name || '';
  };

  const header = (
    <PageHeader
      trail={isChapterView
        ? [
            <ChapterLink onClick={handleBackToToc}>{t('common.read')}</ChapterLink>,
            getVolumeName(),
            displayName(currentChapter, language),
          ]
        : [t('common.read')]}
    >
      <BookmarkDropdown bookmarks={bookmarks} onNavigate={handleNavigateToBookmark} />
      <LanguageSwitcher />
      {IS_DEMO
        ? <Link to="/search">{t('common.search')}</Link>
        : <Link to="/chat">{t('common.chat')}</Link>}
      <Link to="/about">{t('common.about')}</Link>
    </PageHeader>
  );

  if (loading || failed) {
    return (
      <PageContainer>
        {header}
        <LoadingContainer role="status">
          {failed ? t('readPage.loadFailed') : t('readPage.loadingToc')}
        </LoadingContainer>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      {header}

      {isChapterView ? (
        <ReadingView
          volume={Number(currentVolume)}
          chapter={currentChapter}
          page={currentPage}
          onNavigateToToc={handleBackToToc}
          onNavigate={handleReaderNavigate}
          highlightPassageIndex={highlightPassageIndex}
          showBoth={searchParams.get('both') === '1'}
        />
      ) : (
        <>
          <TocHeader>
            <Title>{t('readPage.title')}</Title>
            <Subtitle>
              {t('readPage.subtitle', { count: volumes.reduce((sum, v) => sum + v.total_passages, 0) })}
            </Subtitle>
            <BilingualTocNote>
              <BilingualGlyph aria-hidden="true"><span>FR</span><span>EN</span></BilingualGlyph>
              {t('readPage.bilingualTocNote')}{readApi.hasFrenchOnly && ` ${t('readPage.frenchOnly')}`}
            </BilingualTocNote>
          </TocHeader>

          {lastPosition && (
            <div style={{ maxWidth: '720px', margin: '0 auto', padding: '0 1.5rem', display: 'flex' }}>
              <ContinueBanner onClick={handleContinueReading}>
                <ContinueIcon>&#9654;</ContinueIcon>
                <ContinueTextGroup>
                  <ContinueTitle>{t('readPage.continueReading')}</ContinueTitle>
                  <ContinueDetail>
                    {volumes.find(v => v.volume === lastPosition.volume)?.volume_name || `Volume ${lastPosition.volume}`}
                    {' \u2014 '}
                    {displayName(lastPosition.chapter, language)}
                  </ContinueDetail>
                </ContinueTextGroup>
              </ContinueBanner>
            </div>
          )}

          <TableOfContents
            volumes={volumes}
            onSelectChapter={handleSelectChapter}
          />
        </>
      )}
    </PageContainer>
  );
};

export default ReadPage;
