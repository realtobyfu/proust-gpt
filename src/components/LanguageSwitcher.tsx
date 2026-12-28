import React from 'react';
import styled from 'styled-components';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../contexts/LanguageContext';

const Wrapper = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
`;

const Option = styled.button<{ $active: boolean }>`
  background: none;
  border: none;
  padding: 0.35rem 0.15rem;
  cursor: pointer;
  font-family: inherit;
  font-size: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  font-weight: ${props => props.$active ? 600 : 400};
  color: ${props => props.$active ? '#333' : '#6e6459'};
  transition: color 0.15s ease;

  &:hover {
    color: ${props => props.$active ? '#333' : '#8b4513'};
  }
`;

const Separator = styled.span`
  color: #ccc;
  font-weight: 300;
  user-select: none;
`;

const LanguageSwitcher: React.FC = () => {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();

  return (
    <Wrapper role="group" aria-label={t('common.language')}>
      <Option $active={language === 'fr'} aria-pressed={language === 'fr'} aria-label="Français" onClick={() => setLanguage('fr')}>
        FR
      </Option>
      <Separator aria-hidden="true">|</Separator>
      <Option $active={language === 'en'} aria-pressed={language === 'en'} aria-label="English" onClick={() => setLanguage('en')}>
        EN
      </Option>
    </Wrapper>
  );
};

export default LanguageSwitcher;
