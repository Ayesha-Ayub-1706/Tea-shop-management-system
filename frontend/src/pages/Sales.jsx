import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  IndianRupee,
  Info,
  Pencil,
  Save,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import DatePickerBar from '../components/DatePickerBar';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  formatCurrency,
  formatDisplayDate,
  formatSignedCurrency,
} from '../utils/format';

export default function Sales({ selectedDate, onDateChange, notify }) {
  const { t, lang, currency } = useLanguage();

  const [existingId, setExistingId] = useState(null);
  const [tokenSales, setTokenSales] = useState('');
  const [cash, setCash] = useState('');
  const [upi, setUpi] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [loadingDay, setLoadingDay] = useState(true);
  const [saving, setSaving] = useState(false);

  const [history, setHistory] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadDay = useCallback(async () => {
    setLoadingDay(true);
    setFormError('');
    try {
      const res = await api.getSaleByDate(selectedDate);
      if (res.exists && res.record) {
        setExistingId(res.record.id);
        setTokenSales(String(res.record.token_machine_sales));
        setCash(String(res.record.cash_collected));
        setUpi(String(res.record.upi_collected));
        setNotes(res.record.notes || '');
      } else {
        setExistingId(null);
        setTokenSales('');
        setCash('');
        setUpi('');
        setNotes('');
      }
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setLoadingDay(false);
    }
  }, [selectedDate, notify, t.common.errorGeneric]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.getSales();
      setHistory(Array.isArray(res) ? res : res.results || []);
    } catch {
      // handled silently on secondary list
    }
  }, []);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const tokenNum = tokenSales === '' ? 0 : Number(tokenSales);
  const cashNum = cash === '' ? 0 : Number(cash);
  const upiNum = upi === '' ? 0 : Number(upi);
  const hasNumbers = tokenSales !== '' || cash !== '' || upi !== '';
  const safeValid =
    !Number.isNaN(tokenNum) && !Number.isNaN(cashNum) && !Number.isNaN(upiNum);
  const totalCollections = safeValid ? cashNum + upiNum : 0;
  const difference = safeValid ? totalCollections - tokenNum : 0;
  const previewStatus = !hasNumbers
    ? 'no_record'
    : difference === 0
    ? 'match'
    : difference < 0
    ? 'below'
    : 'above';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      tokenSales === '' ||
      cash === '' ||
      upi === '' ||
      Number.isNaN(tokenNum) ||
      Number.isNaN(cashNum) ||
      Number.isNaN(upiNum)
    ) {
      setFormError(t.sales.errNumber);
      return;
    }
    if (tokenNum < 0 || cashNum < 0 || upiNum < 0) {
      setFormError(t.sales.errNegative);
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        date: selectedDate,
        token_machine_sales: tokenNum.toFixed(2),
        cash_collected: cashNum.toFixed(2),
        upi_collected: upiNum.toFixed(2),
        notes: notes.trim(),
      };
      if (existingId) {
        await api.updateSale(existingId, payload);
        notify(t.common.updatedSuccess, 'success');
      } else {
        await api.createSale(payload);
        notify(t.common.savedSuccess, 'success');
      }
      await loadDay();
      await loadHistory();
    } catch (err) {
      if (err.data?.existing_id) {
        setFormError(t.sales.duplicateBlocked);
        await loadDay();
      } else {
        setFormError(err.message || t.common.errorGeneric);
      }
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteSale(deleteTarget.id);
      notify(t.common.deletedSuccess, 'success');
      setDeleteTarget(null);
      await loadDay();
      await loadHistory();
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.sales.title}</h1>
          <p className="page-subtitle">{t.sales.subtitle}</p>
        </div>
        <DatePickerBar date={selectedDate} onChange={onDateChange} />
      </div>

      {/* Neutral reminder */}
      <div className="status-banner info">
        <Info size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>{t.sales.neutralReminder}</div>
      </div>

      <div className="two-col-asym">
        {/* Form Card */}
        <div className="card">
          <h2 className="card-title">
            <IndianRupee size={20} color="var(--primary)" />
            {formatDisplayDate(selectedDate, lang)}
          </h2>

          {!loadingDay && (
            <div className={`status-banner ${existingId ? 'info' : 'no_record'}`} style={{ marginBottom: 14 }}>
              <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>{existingId ? t.sales.existingFound : t.sales.newEntryHint}</div>
            </div>
          )}

          {loadingDay ? (
            <div className="empty-state">{t.common.loading}</div>
          ) : (
            <form onSubmit={handleSubmit} className="form-grid" noValidate>
              <div className="field">
                <label htmlFor="token-sales">{t.sales.tokenSales}</label>
                <input
                  id="token-sales"
                  className="input input-big num"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="0"
                  value={tokenSales}
                  onChange={(e) => {
                    setTokenSales(e.target.value);
                    setFormError('');
                  }}
                />
              </div>

              <div className="two-col" style={{ gap: 12 }}>
                <div className="field">
                  <label htmlFor="cash-collected">{t.sales.cashCollected}</label>
                  <input
                    id="cash-collected"
                    className="input input-big num"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={cash}
                    onChange={(e) => {
                      setCash(e.target.value);
                      setFormError('');
                    }}
                  />
                </div>

                <div className="field">
                  <label htmlFor="upi-collected">{t.sales.upiCollected}</label>
                  <input
                    id="upi-collected"
                    className="input input-big num"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={upi}
                    onChange={(e) => {
                      setUpi(e.target.value);
                      setFormError('');
                    }}
                  />
                </div>
              </div>

              {/* Live Calculation Preview */}
              <div className="calc-preview">
                <div className="calc-line">
                  <span>{t.sales.autoTotal}</span>
                  <strong className="num">{formatCurrency(totalCollections, currency)}</strong>
                </div>
                <div className="calc-line total">
                  <span>{t.sales.difference}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="num">
                      {hasNumbers ? formatSignedCurrency(difference, currency) : '—'}
                    </span>
                    <StatusBadge status={previewStatus} />
                  </div>
                </div>
                {hasNumbers && (
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    {previewStatus === 'match' ? (
                      <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : (
                      <AlertCircle size={16} color="var(--warn)" style={{ flexShrink: 0, marginTop: 2 }} />
                    )}
                    <span>
                      {previewStatus === 'match'
                        ? t.status.matchHint
                        : previewStatus === 'below'
                        ? t.status.belowHint
                        : t.status.aboveHint}
                    </span>
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="sales-notes">{t.common.notes}</label>
                <textarea
                  id="sales-notes"
                  className="textarea"
                  placeholder={t.sales.notesPlaceholder}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {formError && <div className="field-error">{formError}</div>}

              <div className="btn-row">
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
                  <Save size={18} />
                  {existingId ? t.sales.updateSales : t.sales.saveSales}
                </button>
                {existingId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ color: 'var(--danger)' }}
                    onClick={() =>
                      setDeleteTarget({
                        id: existingId,
                        date: selectedDate,
                        token_machine_sales: tokenNum,
                      })
                    }
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Recent Sales History */}
        <div className="card">
          <h2 className="card-title">{t.sales.recentHistory}</h2>
          {history.length === 0 ? (
            <div className="empty-state">{t.common.noData}</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t.common.date}</th>
                    <th className="right">{t.reports.tokenSales}</th>
                    <th className="right">{t.reports.cash}</th>
                    <th className="right">{t.reports.upi}</th>
                    <th className="right">{t.reports.collections}</th>
                    <th className="right">{t.reports.diff}</th>
                    <th>{t.reports.status}</th>
                    <th className="right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((s) => (
                    <tr
                      key={s.id}
                      style={
                        s.date === selectedDate
                          ? { background: 'var(--primary-soft)' }
                          : undefined
                      }
                    >
                      <td style={{ fontWeight: 600 }}>{formatDisplayDate(s.date, lang)}</td>
                      <td className="right num">{formatCurrency(s.token_machine_sales, currency)}</td>
                      <td className="right num">{formatCurrency(s.cash_collected, currency)}</td>
                      <td className="right num">{formatCurrency(s.upi_collected, currency)}</td>
                      <td className="right num" style={{ fontWeight: 600 }}>
                        {formatCurrency(s.total_collections, currency)}
                      </td>
                      <td className="right num">{formatSignedCurrency(s.difference, currency)}</td>
                      <td>
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="right">
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn-icon"
                            title={t.common.edit}
                            onClick={() => onDateChange(s.date)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon danger"
                            title={t.common.delete}
                            onClick={() => setDeleteTarget(s)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.sales.deleteTitle}
        message={
          deleteTarget
            ? `${formatDisplayDate(deleteTarget.date, lang)} — ${formatCurrency(
                deleteTarget.token_machine_sales,
                currency
              )}`
            : ''
        }
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
