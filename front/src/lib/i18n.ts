import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import ja from '../locales/ja.json';
import en from '../locales/en.json';

i18n
  .use(LanguageDetector) // ブラウザの言語設定を自動検出
  .use(initReactI18next) // react-i18nextを初期化
  .init({
    resources: {
      ja: {
        translation: ja,
      },
      en: {
        translation: en,
      },
    },
    fallbackLng: 'ja', // フォールバック言語
    lng: 'ja', // デフォルト言語
    interpolation: {
      escapeValue: false, // Reactは既にXSS対策されているため
    },
    detection: {
      order: ['localStorage', 'navigator'], // ローカルストレージを優先、次にブラウザ設定
      caches: ['localStorage'], // 選択した言語をローカルストレージに保存
    },
  });

export default i18n;
