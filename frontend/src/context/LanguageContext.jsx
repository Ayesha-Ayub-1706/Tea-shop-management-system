import React, { createContext, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import { api } from '../api/client';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem('tea_shop_lang') || 'en';
    } catch {
      return 'en';
    }
  });
  const [shopSettings, setShopSettings] = useState({
    shop_name: 'Sri Sai Tea Shop',
    owner_name: '',
    default_language: 'en',
    currency_symbol: '₹',
  });

  useEffect(() => {
    let mounted = true;
    api
      .getSettings()
      .then((data) => {
        if (!mounted || !data) return;
        setShopSettings(data);
        const savedLocal = localStorage.getItem('tea_shop_lang');
        if (!savedLocal && data.default_language) {
          setLangState(data.default_language);
        }
      })
      .catch(() => {
        // Offline / server not yet ready — handled gracefully by pages
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setLang = (nextLang) => {
    const valid = nextLang === 'te' ? 'te' : 'en';
    setLangState(valid);
    try {
      localStorage.setItem('tea_shop_lang', valid);
    } catch {
      // ignore storage errors
    }
  };

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t,
        shopSettings,
        setShopSettings,
        currency: shopSettings.currency_symbol || '₹',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
