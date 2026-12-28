import React, { useState, useEffect, useMemo } from 'react';
import styled from 'styled-components';
import { useNavigate, Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import ProustImage from './assets/proust.jpg';
import LanguageSwitcher from './components/LanguageSwitcher';
import ReadingPaths from './components/ReadingPaths';
import { readApi } from '@read-api';
import { PathStep, readUrl } from './api/types';
import { IS_DEMO } from './demo/flag';

// ── Helpers ───────────────────────────────────────────────────────────────────

function shuffleArray<T>(arr: T[]): T[] {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// ── Data ──────────────────────────────────────────────────────────────────────

const EXPLORE_PROMPTS = [
  { textKey: 'landing.explorePrompts.madeleine', promptKey: 'landing.exploreFullPrompts.madeleine' },
  { textKey: 'landing.explorePrompts.swannOdette', promptKey: 'landing.exploreFullPrompts.swannOdette' },
  { textKey: 'landing.explorePrompts.memory', promptKey: 'landing.exploreFullPrompts.memory' },
  { textKey: 'landing.explorePrompts.twoWays', promptKey: 'landing.exploreFullPrompts.twoWays' },
  { textKey: 'landing.explorePrompts.jealousy', promptKey: 'landing.exploreFullPrompts.jealousy' },
  { textKey: 'landing.explorePrompts.timeAging', promptKey: 'landing.exploreFullPrompts.timeAging' },
  { textKey: 'landing.explorePrompts.artBeauty', promptKey: 'landing.exploreFullPrompts.artBeauty' },
  { textKey: 'landing.explorePrompts.sleepDreams', promptKey: 'landing.exploreFullPrompts.sleepDreams' },
  { textKey: 'landing.explorePrompts.desireIllusion', promptKey: 'landing.exploreFullPrompts.desireIllusion' },
  { textKey: 'landing.explorePrompts.habitFeeling', promptKey: 'landing.exploreFullPrompts.habitFeeling' },
  { textKey: 'landing.explorePrompts.martinville', promptKey: 'landing.exploreFullPrompts.martinville' },
  { textKey: 'landing.explorePrompts.socialClimbing', promptKey: 'landing.exploreFullPrompts.socialClimbing' },
];

const REFLECT_PROMPTS = [
  { textKey: 'landing.reflectPrompts.taste', promptKey: 'landing.reflectFullPrompts.taste' },
  { textKey: 'landing.reflectPrompts.changed', promptKey: 'landing.reflectFullPrompts.changed' },
  { textKey: 'landing.reflectPrompts.place', promptKey: 'landing.reflectFullPrompts.place' },
  { textKey: 'landing.reflectPrompts.moment', promptKey: 'landing.reflectFullPrompts.moment' },
  { textKey: 'landing.reflectPrompts.misremember', promptKey: 'landing.reflectFullPrompts.misremember' },
  { textKey: 'landing.reflectPrompts.outgrowing', promptKey: 'landing.reflectFullPrompts.outgrowing' },
];

// ── Styled Components ─────────────────────────────────────────────────────────

const Container = styled.div`
  font-family: 'Georgia', serif;
  color: #333;
  background-color: #f7f4f0;
  min-height: 100vh;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-left: 5rem;
  position: relative;
  overflow-x: hidden;

  @media (max-width: 1024px) {
    padding-left: 3rem;
  }

  @media (max-width: 768px) {
    padding-left: 1.5rem;
    padding-right: 1.5rem;
    padding-top: 4rem;
    justify-content: flex-start;
  }
`;

const HeaderTitle = styled.h1`
  margin-bottom: 2rem;
  margin-left: 1rem;
  font-family: "Belgrano", serif;
  font-style: normal;
  font-weight: 400;
  font-size: 4.5rem;

  @media (max-width: 1024px) {
    font-size: 3.5rem;
  }

  @media (max-width: 768px) {
    font-size: 2.8rem;
    margin-left: 0;
  }
`;

const SubHeader = styled.p`
  margin-left: 1rem;
  font-size: 1.2rem;
  line-height: 1.6;
  max-width: 34rem;
  color: #555;
  margin-bottom: 1.75rem;

  @media (max-width: 768px) {
    margin-left: 0;
    font-size: 1.05rem;
  }
`;

const StartBlock = styled.div`
  margin: 0 0 2rem 1rem;

  @media (max-width: 768px) {
    margin-left: 0;
  }
`;

const StartButton = styled(Link)`
  display: inline-block;
  padding: 0.9rem 1.6rem;
  border-radius: 10px;
  background: #8b4513;
  color: #fff;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 1.05rem;
  font-weight: 500;
  transition: background-color 0.2s ease;

  &:hover {
    background: #6b3410;
  }

  @media (max-width: 768px) {
    display: block;
    text-align: center;
  }
`;

const StartNote = styled.p`
  margin: 0.6rem 0 0;
  font-size: 0.98rem;
  color: #5f5648;
`;

const OtherWays = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.5rem;
  margin-top: 0.75rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.95rem;

  a, button {
    background: none;
    border: none;
    padding: 0.35rem 0;
    font: inherit;
    color: #8b4513;
    text-decoration: underline;
    cursor: pointer;

    &:hover {
      color: #6b3410;
    }
  }
`;

const DemoNote = styled.p`
  max-width: 34rem;
  margin: 1.5rem 1rem 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  line-height: 1.55;
  color: #6e6459;

  a {
    color: #8b4513;
    text-decoration: underline;
  }

  @media (max-width: 768px) {
    margin-left: 0;
    margin-right: 0;
  }
`;

const Question = styled.p`
  font-family: 'IBM Plex Sans', serif;
  font-style: italic;
  font-weight: 400;
  margin-left: 1rem;
  font-size: 1.1rem;
  color: #2a2a2a;
  margin-bottom: 10px;

  @media (max-width: 768px) {
    margin-left: 0;
  }
`;

const SearchForm = styled.form`
  margin-left: 1rem;
  margin-top: 0.75rem;
  margin-bottom: 1.5rem;
  max-width: 28rem;

  @media (max-width: 768px) {
    margin-left: 0;
    max-width: 100%;
  }
`;

const SearchInputPill = styled.div`
  display: flex;
  align-items: center;
  position: relative;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid #d4ccc3;
  border-radius: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  transition: box-shadow 0.2s ease, border-color 0.2s ease;

  &:focus-within {
    border-color: #8b4513;
    box-shadow: 0 4px 20px rgba(139, 69, 19, 0.1);
  }
`;

const SearchInput = styled.input`
  width: 100%;
  padding: 0.8rem 3.2rem 0.8rem 1.1rem;
  border: none;
  border-radius: 24px;
  font-size: 0.95rem;
  color: #333;
  background: transparent;
  font-family: 'Georgia', serif;

  &::placeholder {
    color: #6e6459;
    font-style: italic;
  }

  &:focus {
    outline: none;
  }
`;

const SearchSendButton = styled.button`
  position: absolute;
  right: 6px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background-color: #8b4513;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  transition: background-color 0.2s ease;

  &:hover {
    background-color: #6b3410;
  }
`;

const ButtonContainer = styled.div<{ $noWrap?: boolean }>`
  display: flex;
  justify-content: flex-start;
  gap: 12px;
  flex-wrap: ${props => props.$noWrap ? 'nowrap' : 'wrap'};
  margin-bottom: 0.5rem;
  max-width: 36rem;
  padding-left: 1rem;

  @media (max-width: 768px) {
    padding-left: 0;
    max-width: 100%;
    flex-wrap: wrap;
  }
`;

const Button = styled.button<{ $mode?: 'explore' | 'reflect' }>`
  font-family: 'IBM Plex Sans', serif;
  font-style: normal;
  font-weight: 400;
  color: ${props => props.$mode === 'reflect' ? '#4a5a4a' : '#3a3028'};
  background: ${props => props.$mode === 'reflect' ? 'rgba(90, 107, 90, 0.06)' : 'rgba(58, 48, 40, 0.04)'};
  border: 1px solid ${props => props.$mode === 'reflect' ? '#8a9b8a' : '#3a3028'};
  border-radius: 10px;
  padding: 12px 16px;
  cursor: pointer;
  font-size: 0.95rem;
  text-align: center;
  transition: all 0.2s ease;

  &:hover {
    background-color: ${props => props.$mode === 'reflect' ? 'rgba(90, 107, 90, 0.14)' : '#f1ede9'};
    transform: translateY(-1px);
    box-shadow: 0 2px 8px ${props => props.$mode === 'reflect' ? 'rgba(90, 107, 90, 0.15)' : 'rgba(58, 48, 40, 0.15)'};
  }

  &:focus {
    outline: none;
    border-color: ${props => props.$mode === 'reflect' ? '#5a6b5a' : '#564a40'};
    box-shadow: 0 0 0 3px ${props => props.$mode === 'reflect' ? 'rgba(90, 107, 90, 0.2)' : 'rgba(58, 48, 40, 0.2)'};
  }

  @media (max-width: 768px) {
    flex: 1 1 calc(50% - 6px);
    min-width: 0;
  }
`;

const ModeDivider = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  max-width: 28rem;
  padding-left: 1rem;
  margin: 0.75rem 0;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: #d4ccc3;
  }

  @media (max-width: 768px) {
    padding-left: 0;
    max-width: 100%;
  }
`;

const ModeDividerText = styled.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  white-space: nowrap;
`;

const MainRow = styled.div`
  display: flex;
  align-items: center;
  gap: 2rem;
  width: 100%;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
  }
`;

const ContentColumn = styled.div`
  flex: 1;
  min-width: 0;
`;

const ProustSection = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
  margin-right: 4rem;

  @media (max-width: 1024px) {
    margin-right: 1rem;
  }

  @media (max-width: 768px) {
    display: none;
  }
`;

const ProustImageContainer = styled.img`
  width: 15rem;
  height: auto;
  border-radius: 8px;
  opacity: 0.85;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12);
  transition: opacity 0.3s ease;

  @media (max-width: 1024px) {
    width: 12rem;
  }

  &:hover {
    opacity: 1;
  }
`;

const TopNavLinks = styled.div`
  position: absolute;
  top: 1.5rem;
  right: 2rem;
  display: flex;
  gap: 1.5rem;
  align-items: center;
  z-index: 10;
`;

const NavLink = styled(Link)`
  font-family: 'IBM Plex Sans', sans-serif;
  font-weight: 400;
  font-size: 1rem;
  color: #333;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
`;

const FloatingChatButton = styled.button`
  position: fixed;
  bottom: 3rem;
  right: 2rem;
  width: 56px;
  height: 56px;
  background-color: #8b4513;
  color: #fff;
  border: none;
  border-radius: 50%;
  padding: 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(139, 69, 19, 0.3);
  transition: all 0.2s ease;
  z-index: 100;

  &:hover {
    background-color: #6b3410;
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(139, 69, 19, 0.4);
  }
`;

const NewChatChip = styled.button`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 1.3rem;
  line-height: 1;
  color: #5a6b5a;
  background: rgba(90, 107, 90, 0.06);
  border: 1px dashed #8a9b8a;
  border-radius: 10px;
  padding: 12px 18px;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background-color: rgba(90, 107, 90, 0.14);
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(90, 107, 90, 0.15);
  }

  &:focus {
    outline: none;
    border-color: #5a6b5a;
    box-shadow: 0 0 0 3px rgba(90, 107, 90, 0.2);
  }

  @media (max-width: 768px) {
    padding: 12px 16px;
  }
`;

// ── Component ─────────────────────────────────────────────────────────────────

const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState('');
  const [showPaths, setShowPaths] = useState(false);
  const [hasHistory, setHasHistory] = useState(false);

  const exploreChips = useMemo(() => shuffleArray(EXPLORE_PROMPTS).slice(0, 3), []);
  const reflectChips = useMemo(() => shuffleArray(REFLECT_PROMPTS).slice(0, 2), []);

  const topics = (t('search.topics', { returnObjects: true }) as unknown as string[]).slice(0, 4);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('proust-sessions-index');
      const sessions = raw ? JSON.parse(raw) : [];
      setHasHistory(sessions.some((s: any) => s.messageCount > 0));
    } catch { /* ignore */ }
  }, []);

  const explore = (query: string) => {
    if (IS_DEMO) navigate(`/search?${new URLSearchParams({ q: query })}`);
    else navigate('/chat', { state: { mode: 'explore_lost_time', prompt: query } });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    explore(inputValue.trim());
  };

  const handleChipClick = (mode: string, prompt: string) => {
    navigate('/chat', { state: { mode, prompt } });
  };

  const handleSelectStep = (step: PathStep) => {
    setShowPaths(false);
    if (step.location) navigate(readUrl(step.location));
    else if (step.prompt) explore(step.prompt);
  };

  return (
    <Container>
      <TopNavLinks>
        <LanguageSwitcher />
        <NavLink to="/read">{t('common.read')}</NavLink>
        <NavLink to="/about">{t('common.about')}</NavLink>
      </TopNavLinks>

      <MainRow>
        <ContentColumn>
          <HeaderTitle>{t('common.proustGpt')}</HeaderTitle>
          <SubHeader>{t('landing.subtitle')}</SubHeader>

          <StartBlock>
            <StartButton to={readUrl(readApi.startAt)}>
              {t(IS_DEMO ? 'landing.startMadeleine' : 'landing.startFirstPage')}
            </StartButton>
            <StartNote>{t(IS_DEMO ? 'landing.startMadeleineNote' : 'landing.startFirstPageNote')}</StartNote>
            <OtherWays>
              <button onClick={() => setShowPaths(true)} aria-haspopup="dialog">
                {t('landing.newToProust')}
              </button>
              <Link to="/read">{t('landing.browseVolumes')}</Link>
            </OtherWays>
          </StartBlock>

          <Question>{t(IS_DEMO ? 'landing.searchQuestion' : 'landing.question')}</Question>

          <SearchForm onSubmit={handleSearchSubmit}>
            <SearchInputPill>
              <SearchInput
                type="text"
                placeholder={t(IS_DEMO ? 'search.placeholder' : 'landing.placeholder')}
                aria-label={t(IS_DEMO ? 'search.title' : 'landing.question')}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
              />
              <SearchSendButton type="submit" aria-label={t('common.search')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
              </SearchSendButton>
            </SearchInputPill>
          </SearchForm>

          {IS_DEMO ? (
            <>
              <ButtonContainer>
                {topics.map(topic => (
                  <Button key={topic} $mode="explore" onClick={() => explore(topic)}>
                    {topic}
                  </Button>
                ))}
              </ButtonContainer>
              <DemoNote>
                <Trans i18nKey="landing.demoNote" components={[<Link to="/about" />]} />
              </DemoNote>
            </>
          ) : (
            <>
              <ButtonContainer>
                {exploreChips.map((chip) => (
                  <Button
                    key={chip.textKey}
                    $mode="explore"
                    onClick={() => handleChipClick('explore_lost_time', t(chip.promptKey))}
                  >
                    {t(chip.textKey)}
                  </Button>
                ))}
              </ButtonContainer>

              <ModeDivider>
                <ModeDividerText>{t('landing.divider')}</ModeDividerText>
              </ModeDivider>

              <ButtonContainer $noWrap>
                {reflectChips.map((chip) => (
                  <Button
                    key={chip.textKey}
                    $mode="reflect"
                    onClick={() => handleChipClick('reflect', t(chip.promptKey))}
                  >
                    {t(chip.textKey)}
                  </Button>
                ))}
                <NewChatChip aria-label={t('chat.newConversation')} onClick={() => navigate('/chat', { state: { mode: 'reflect', prompt: '' } })}>
                  +
                </NewChatChip>
              </ButtonContainer>
            </>
          )}
        </ContentColumn>

        <ProustSection>
          <ProustImageContainer src={ProustImage} alt="Marcel Proust" />
        </ProustSection>
      </MainRow>

      {showPaths && (
        <ReadingPaths
          onClose={() => setShowPaths(false)}
          onSelectStep={handleSelectStep}
        />
      )}

      {!IS_DEMO && hasHistory && (
        <FloatingChatButton aria-label={t('chat.conversations')} onClick={() => navigate('/chat', { state: { resumeLastSession: true } })}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" strokeWidth="2" strokeLinecap="round"
               strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </FloatingChatButton>
      )}
    </Container>
  );
};

export default LandingPage;
