import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Globe,
  Info,
  Save,
  Store,
} from 'lucide-react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

export default function Settings({ notify }) {
  const { t, lang, setLang, shopSettings, setShopSettings } = useLanguage();

  const [shopName, setShopName] = useState(shopSettings.shop_name || '');
  const [ownerName, setOwnerName] = useState(shopSettings.owner_name || '');
  const [defaultLang, setDefaultLang] = useState(shopSettings.default_language || lang);
  const [saving, setSaving] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    setShopName(shopSettings.shop_name || '');
    setOwnerName(shopSettings.owner_name || '');
    setDefaultLang(shopSettings.default_language || lang);
  }, [shopSettings, lang]);

  useEffect(() => {
    api
      .health()
      .then((res) => setHealth(res))
      .catch(() => setHealth(null));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    setSaving(true);
    try {
      const updated = await api.updateSettings({
        shop_name: shopName.trim(),
        owner_name: ownerName.trim(),
        default_language: defaultLang,
      });
      setShopSettings(updated);
      setLang(updated.default_language);
      notify(t.common.savedSuccess, 'success');
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.settings.title}</h1>
          <p className="page-subtitle">{t.settings.subtitle}</p>
        </div>
      </div>

      <div className="two-col">
        {/* Shop Info */}
        <div className="card">
          <h2 className="card-title">
            <Store size={20} color="var(--primary)" />
            {t.settings.shopDetails}
          </h2>
          <form onSubmit={handleSave} className="form-grid">
            <div className="field">
              <label htmlFor="s-shop-name">{t.settings.shopName} *</label>
              <input
                id="s-shop-name"
                className="input"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="s-owner">{t.settings.ownerName}</label>
              <input
                id="s-owner"
                className="input"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="s-lang">{t.settings.defaultLang}</label>
              <select
                id="s-lang"
                className="select"
                value={defaultLang}
                onChange={(e) => setDefaultLang(e.target.value)}
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={18} />
              {t.settings.saveSettings}
            </button>
          </form>
        </div>

        {/* Language & Status */}
        <div className="stack">
          <div className="card">
            <h2 className="card-title">
              <Globe size={20} color="var(--primary)" />
              {t.settings.languageSection}
            </h2>
            <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '0.94rem' }}>
              {t.settings.languageHint}
            </p>
            <div className="btn-row">
              <button
                type="button"
                className={`btn ${lang === 'en' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setLang('en');
                  setDefaultLang('en');
                }}
              >
                English
              </button>
              <button
                type="button"
                className={`btn ${lang === 'te' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setLang('te');
                  setDefaultLang('te');
                }}
              >
                తెలుగు
              </button>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title">
              <Database size={20} color="var(--primary)" />
              {t.settings.backendStatus}
            </h2>
            {health ? (
              <div className="stack" style={{ gap: 10 }}>
                <div className="status-banner match">
                  <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <strong>{t.settings.connected}</strong>
                    <div style={{ fontSize: '0.88rem', marginTop: 2 }}>
                      {t.nav.expenses}: {health.counts?.expenses ?? 0} · {t.nav.sales}: {health.counts?.sales ?? 0} · {t.nav.wages}: {health.counts?.wages ?? 0}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {t.settings.dataSafetyNote}
                </div>
              </div>
            ) : (
              <div className="status-banner below">
                <Info size={20} />
                <span>{t.common.connectionError}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Backup & Export */}
      <div className="card">
        <h2 className="card-title">
          <Download size={20} color="var(--primary)" />
          {t.settings.backupSection}
        </h2>
        <p style={{ margin: '0 0 18px', color: 'var(--text-muted)', fontSize: '0.94rem' }}>
          {t.settings.backupHint}
        </p>

        <div className="two-col" style={{ marginBottom: 18 }}>
          <div className="record-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <div className="record-title">
                <Database size={18} color="var(--primary)" />
                {t.settings.downloadSqlite}
              </div>
              <div className="record-meta" style={{ marginTop: 4 }}>{t.settings.downloadSqliteDesc}</div>
            </div>
            <a className="btn btn-primary" href={api.backupUrls.sqlite} download>
              <Download size={18} />
              {t.common.download} (.sqlite3)
            </a>
          </div>

          <div className="record-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <div className="record-title">
                <FileJson size={18} color="var(--primary)" />
                {t.settings.downloadJson}
              </div>
              <div className="record-meta" style={{ marginTop: 4 }}>{t.settings.downloadJsonDesc}</div>
            </div>
            <a className="btn btn-soft" href={api.backupUrls.json} download>
              <Download size={18} />
              {t.common.download} (.json)
            </a>
          </div>
        </div>

        <div>
          <div style={{ fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileSpreadsheet size={18} color="var(--success)" />
            {t.settings.exportCsvTitle}
          </div>
          <div className="btn-row">
            <a className="btn btn-secondary btn-sm" href={api.backupUrls.csvExpenses} download>
              <Download size={15} />
              {t.settings.exportExpensesCsv}
            </a>
            <a className="btn btn-secondary btn-sm" href={api.backupUrls.csvSales} download>
              <Download size={15} />
              {t.settings.exportSalesCsv}
            </a>
            <a className="btn btn-secondary btn-sm" href={api.backupUrls.csvWages} download>
              <Download size={15} />
              {t.settings.exportWagesCsv}
            </a>
          </div>
        </div>
      </div>

      {/* About */}
      <div className="card">
        <h2 className="card-title">{t.settings.aboutTitle}</h2>
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>{t.settings.aboutDesc}</p>
      </div>
    </div>
  );
}
