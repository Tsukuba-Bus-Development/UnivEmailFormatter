import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Globe2 } from 'lucide-react';
import './LanguageSwitcher.css';

type LanguageOption = {
  code: 'ja' | 'en';
  label: string;
  emoji: string;
};

const languages: LanguageOption[] = [
  { code: 'ja', label: '日本語', emoji: '🇯🇵' },
  { code: 'en', label: 'English', emoji: '🌐' },
];

const LanguageSwitcher = () => {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const changeLanguage = useCallback(
    (lng: LanguageOption['code']) => {
      i18n.changeLanguage(lng);
      setIsOpen(false);
    },
    [i18n]
  );

  const activeLanguage =
    languages.find(lang => i18n.language.startsWith(lang.code)) ?? languages[0];

  return (
    <div
      className={`language-switcher${isOpen ? ' is-open' : ''}`}
      role="group"
      aria-label="言語選択"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={() => setIsOpen(false)}
    >
      <button
        type="button"
        className="lang-toggle"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <Globe2 className="lang-globe-icon" size={18} aria-hidden="true" />
        <span className="lang-label">{activeLanguage.label}</span>
        <ChevronDown className="lang-caret-icon" size={16} aria-hidden="true" />
      </button>

      <div className="language-menu" role="menu">
        {languages.map(lang => (
          <button
            key={lang.code}
            type="button"
            className={`lang-menu-item${
              activeLanguage.code === lang.code ? ' is-active' : ''
            }`}
            onClick={() => changeLanguage(lang.code)}
            role="menuitem"
            aria-label={`${lang.label}に切り替え`}
          >
            <span className="lang-emoji" aria-hidden="true">
              {lang.emoji}
            </span>
            <span className="lang-menu-label">{lang.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default LanguageSwitcher;
