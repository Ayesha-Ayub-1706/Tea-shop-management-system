import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import DatePickerBar from '../components/DatePickerBar';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  formatCurrency,
  formatDisplayDate,
  QUICK_EXPENSE_SUGGESTIONS,
} from '../utils/format';

const CATEGORY_KEYS = ['milk', 'tea_powder', 'sugar', 'other_supplies', 'misc'];

export default function Expenses({ selectedDate, onDateChange, notify }) {
  const { t, lang, currency } = useLanguage();

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('milk');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(selectedDate);
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [viewMode, setViewMode] = useState('day'); // 'day' | 'all'
  const [filterCat, setFilterCat] = useState('all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState({ results: [], count: 0, total_amount: 0, by_category: [] });
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!editingId) {
      setDate(selectedDate);
    }
  }, [selectedDate, editingId]);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        category: filterCat !== 'all' ? filterCat : undefined,
        search: search.trim() || undefined,
      };
      if (viewMode === 'day') {
        params.date = selectedDate;
      }
      const res = await api.getExpenses(params);
      setData(res);
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, viewMode, filterCat, search, notify, t.common.errorGeneric]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const resetForm = () => {
    setItemName('');
    setCategory('milk');
    setAmount('');
    setNotes('');
    setDate(selectedDate);
    setEditingId(null);
    setFormErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!itemName.trim()) errs.item_name = t.expenses.errItem;
    const numAmt = Number(amount);
    if (!amount || Number.isNaN(numAmt) || numAmt <= 0) errs.amount = t.expenses.errAmount;
    if (!date) errs.date = t.expenses.errDate;
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        item_name: itemName.trim(),
        category,
        amount: numAmt.toFixed(2),
        date,
        notes: notes.trim(),
      };
      if (editingId) {
        await api.updateExpense(editingId, payload);
        notify(t.common.updatedSuccess, 'success');
      } else {
        await api.createExpense(payload);
        notify(t.common.savedSuccess, 'success');
      }
      if (date !== selectedDate && viewMode === 'day') {
        onDateChange(date);
      }
      resetForm();
      loadExpenses();
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (exp) => {
    setEditingId(exp.id);
    setItemName(exp.item_name);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setDate(exp.date);
    setNotes(exp.notes || '');
    setFormErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteExpense(deleteTarget.id);
      notify(t.common.deletedSuccess, 'success');
      if (editingId === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      loadExpenses();
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const suggestions = QUICK_EXPENSE_SUGGESTIONS[lang] || QUICK_EXPENSE_SUGGESTIONS.en;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.expenses.title}</h1>
          <p className="page-subtitle">{t.expenses.subtitle}</p>
        </div>
        <DatePickerBar date={selectedDate} onChange={onDateChange} />
      </div>

      <div className="two-col-asym">
        {/* Add / Edit Form */}
        <div className="card">
          <h2 className="card-title">
            <Receipt size={20} color="var(--primary)" />
            {editingId ? t.expenses.editTitle : t.expenses.addTitle}
          </h2>

          {!editingId && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
                {t.expenses.quickFill}
              </div>
              <div className="chip-row">
                {suggestions.map((s) => (
                  <button
                    key={s.item_name}
                    type="button"
                    className={`chip ${itemName === s.item_name ? 'active' : ''}`}
                    onClick={() => {
                      setItemName(s.item_name);
                      setCategory(s.category);
                      setFormErrors((prev) => ({ ...prev, item_name: undefined }));
                    }}
                  >
                    {s.item_name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-grid" noValidate>
            <div className="field">
              <label htmlFor="exp-item">{t.expenses.itemName} *</label>
              <input
                id="exp-item"
                className="input"
                type="text"
                value={itemName}
                placeholder={t.expenses.itemPlaceholder}
                onChange={(e) => {
                  setItemName(e.target.value);
                  setFormErrors((prev) => ({ ...prev, item_name: undefined }));
                }}
              />
              {formErrors.item_name && <span className="field-error">{formErrors.item_name}</span>}
            </div>

            <div className="field">
              <label htmlFor="exp-category">{t.expenses.category} *</label>
              <select
                id="exp-category"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORY_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {t.categories[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="two-col" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="exp-amount">{t.common.amount} ({currency}) *</label>
                <input
                  id="exp-amount"
                  className="input input-big num"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setFormErrors((prev) => ({ ...prev, amount: undefined }));
                  }}
                />
                {formErrors.amount && <span className="field-error">{formErrors.amount}</span>}
              </div>

              <div className="field">
                <label htmlFor="exp-date">{t.common.date} *</label>
                <input
                  id="exp-date"
                  className="input"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setFormErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                />
                {formErrors.date && <span className="field-error">{formErrors.date}</span>}
              </div>
            </div>

            <div className="field">
              <label htmlFor="exp-notes">{t.common.notes}</label>
              <textarea
                id="exp-notes"
                className="textarea"
                placeholder={t.expenses.notesPlaceholder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="btn-row">
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
                <Plus size={18} />
                {editingId ? t.common.update : t.common.save}
              </button>
              {editingId && (
                <button type="button" className="btn btn-secondary" onClick={resetForm}>
                  {t.common.cancel}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* History List */}
        <div className="stack">
          <div className="stat-card tone-warn" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <div className="stat-label">
                {viewMode === 'day'
                  ? `${t.expenses.dailyTotal} (${formatDisplayDate(selectedDate, lang)})`
                  : `${t.common.total} (${t.expenses.viewAll})`}
              </div>
              <div className="stat-value num" style={{ marginTop: 4 }}>
                {formatCurrency(data.total_amount, currency)}
              </div>
            </div>
            <div className="badge badge-cat" style={{ fontSize: '0.9rem', padding: '6px 12px' }}>
              {data.count} {data.count === 1 ? t.common.entry : t.common.entries}
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${viewMode === 'day' ? 'active' : ''}`}
                  onClick={() => setViewMode('day')}
                >
                  {t.expenses.viewDay}
                </button>
                <button
                  type="button"
                  className={`tab-btn ${viewMode === 'all' ? 'active' : ''}`}
                  onClick={() => setViewMode('all')}
                >
                  {t.expenses.viewAll}
                </button>
              </div>
            </div>

            <div className="two-col" style={{ gap: 10, marginBottom: 14 }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={17}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-soft)' }}
                />
                <input
                  className="input"
                  style={{ paddingLeft: 38 }}
                  type="text"
                  placeholder={t.expenses.searchPlaceholder}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="select"
                aria-label={t.expenses.filterCategory}
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
              >
                <option value="all">{t.common.all} — {t.expenses.category}</option>
                {CATEGORY_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {t.categories[key]}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="empty-state">{t.common.loading}</div>
            ) : data.results.length === 0 ? (
              <div className="empty-state">{t.common.noData}</div>
            ) : (
              <div className="record-list">
                {data.results.map((exp) => (
                  <div key={exp.id} className="record-item">
                    <div className="record-main">
                      <div className="record-title">
                        <span>{exp.item_name}</span>
                        <span className="badge badge-cat">
                          {t.categories[exp.category] || exp.category_label}
                        </span>
                      </div>
                      <div className="record-meta">
                        {formatDisplayDate(exp.date, lang)}
                        {exp.notes ? ` · ${exp.notes}` : ''}
                      </div>
                    </div>
                    <div className="record-right">
                      <span className="record-amount num">{formatCurrency(exp.amount, currency)}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-icon"
                          title={t.common.edit}
                          aria-label={t.common.edit}
                          onClick={() => startEdit(exp)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon danger"
                          title={t.common.delete}
                          aria-label={t.common.delete}
                          onClick={() => setDeleteTarget(exp)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.expenses.deleteTitle}
        message={
          deleteTarget
            ? `${deleteTarget.item_name} — ${formatCurrency(deleteTarget.amount, currency)}`
            : ''
        }
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
