import React from 'react';
import {
  BarChart3,
  Coffee,
  IndianRupee,
  LayoutDashboard,
  Receipt,
  Settings,
  Users,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function LanguageSwitch({ compact = false }) {
  const { lang, setLang } = useLanguage();
  return (
    <div className={`lang-switch ${compact ? 'compact' : ''}`} role="group" aria-label="Language switch">
      <button
        type="button"
        className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
        onClick={() => setLang('en')}
      >
        EN
      </button>
      <button
        type="button"
        className={`lang-btn ${lang === 'te' ? 'active' : ''}`}
        onClick={() => setLang('te')}
      >
        తెలుగు
      </button>
    </div>
  );
}

export default function Layout({ activePage, onNavigate, children }) {
  const { t, shopSettings } = useLanguage();

  const navItems = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'expenses', label: t.nav.expenses, icon: Receipt },
    { id: 'sales', label: t.nav.sales, icon: IndianRupee },
    { id: 'wages', label: t.nav.wages, icon: Users },
    { id: 'reports', label: t.nav.reports, icon: BarChart3 },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const mobileBottomItems = navItems.slice(0, 5);
  const displayShopName = shopSettings.shop_name || t.appName;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Coffee size={24} strokeWidth={2.2} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="brand-title">{displayShopName}</div>
            <div className="brand-sub">{t.appTagline}</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <LanguageSwitch />
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-header">
          <div className="mobile-brand">
            <div className="brand-icon">
              <Coffee size={18} strokeWidth={2.2} />
            </div>
            <span className="mobile-brand-name">{displayShopName}</span>
          </div>
          <div className="mobile-actions">
            <LanguageSwitch compact />
            <button
              type="button"
              className={`btn-icon ${activePage === 'settings' ? 'active' : ''}`}
              aria-label={t.nav.settings}
              onClick={() => onNavigate('settings')}
              style={
                activePage === 'settings'
                  ? { background: 'var(--primary)', color: '#fff', borderColor: 'var(--primary)' }
                  : undefined
              }
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        <main className="page-container">{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const shortLabel =
            item.id === 'sales'
              ? t.nav.sales.split('&')[0].trim()
              : item.id === 'reports'
              ? t.nav.reports.split('&')[0].trim()
              : item.label;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-btn ${activePage === item.id ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={20} />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
