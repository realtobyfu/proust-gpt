import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fr from './locales/fr.json';

const savedLanguage = localStorage.getItem('proust-language')
  || (navigator.language?.startsWith('fr') ? 'fr' : 'en');
document.documentElement.lang = savedLanguage;

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
    },
    lng: savedLanguage,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

// Persist language choice
i18n.on('languageChanged', (lng) => {
  localStorage.setItem('proust-language', lng);
  document.documentElement.lang = lng;
});

export default i18n;
