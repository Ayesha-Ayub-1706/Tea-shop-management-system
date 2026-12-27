import React, { useCallback, useEffect, useState } from 'react';
import {
  History,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import DatePickerBar from '../components/DatePickerBar';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatCurrency, formatDisplayDate } from '../utils/format';

export default function Wages({ selectedDate, onDateChange, notify }) {
  const { t, lang, currency } = useLanguage();
  const [tab, setTab] = useState('payments'); // 'payments' | 'workers'
  const [historyMode, setHistoryMode] = useState('day'); // 'day' | 'all'

  const [workers, setWorkers] = useState([]);
  const [wagesData, setWagesData] = useState({ results: [], count: 0, total_amount: 0 });
  const [loading, setLoading] = useState(true);

  // Payment form state
  const [workerId, setWorkerId] = useState('');
  const [payDate, setPayDate] = useState(selectedDate);
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [editingWageId, setEditingWageId] = useState(null);
  const [payErrors, setPayErrors] = useState({});
  const [savingPay, setSavingPay] = useState(false);

  // Worker form modal state
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState(null);
  const [wName, setWName] = useState('');
  const [wPhone, setWPhone] = useState('');
  const [wRole, setWRole] = useState('');
  const [wDefaultWage, setWDefaultWage] = useState('');
  const [wNotes, setWNotes] = useState('');
  const [workerErrors, setWorkerErrors] = useState({});
  const [savingWorker, setSavingWorker] = useState(false);

  // Individual worker history modal
  const [historyWorker, setHistoryWorker] = useState(null);
  const [workerPayments, setWorkerPayments] = useState({ results: [], total_amount: 0 });
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Delete dialogs
  const [deleteWage, setDeleteWage] = useState(null);
  const [deleteWorker, setDeleteWorker] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!editingWageId) {
      setPayDate(selectedDate);
    }
  }, [selectedDate, editingWageId]);

  const loadWorkers = useCallback(async () => {
    try {
      const res = await api.getWorkers(true);
      setWorkers(Array.isArray(res) ? res : res.results || []);
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    }
  }, [notify, t.common.errorGeneric]);

  const loadWages = useCallback(async () => {
    setLoading(true);
    try {
      const params = historyMode === 'day' ? { date: selectedDate } : {};
      const res = await api.getWages(params);
      setWagesData(res);
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setLoading(false);
    }
  }, [historyMode, selectedDate, notify, t.common.errorGeneric]);

  useEffect(() => {
    loadWorkers();
  }, [loadWorkers]);

  useEffect(() => {
    loadWages();
  }, [loadWages]);

  const activeWorkers = workers.filter((w) => w.is_active);
  const selectedWorkerObj = workers.find((w) => String(w.id) === String(workerId));

  const resetPaymentForm = () => {
    setWorkerId('');
    setPayAmount('');
    setPayNotes('');
    setPayDate(selectedDate);
    setEditingWageId(null);
    setPayErrors({});
  };

  const handleWorkerSelect = (nextId) => {
    setWorkerId(nextId);
    setPayErrors((prev) => ({ ...prev, worker: undefined }));
    const found = workers.find((w) => String(w.id) === String(nextId));
    if (!editingWageId && found && found.default_daily_wage && !payAmount) {
      setPayAmount(String(found.default_daily_wage));
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!workerId) errs.worker = t.wages.errWorker;
    const numAmt = Number(payAmount);
    if (!payAmount || Number.isNaN(numAmt) || numAmt <= 0) errs.amount = t.wages.errAmount;
    setPayErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPay(true);
    try {
      const payload = {
        worker: Number(workerId),
        date: payDate,
        amount: numAmt.toFixed(2),
        notes: payNotes.trim(),
      };
      if (editingWageId) {
        await api.updateWage(editingWageId, payload);
        notify(t.common.updatedSuccess, 'success');
      } else {
        await api.createWage(payload);
        notify(t.common.savedSuccess, 'success');
      }
      if (payDate !== selectedDate && historyMode === 'day') {
        onDateChange(payDate);
      }
      resetPaymentForm();
      await Promise.all([loadWages(), loadWorkers()]);
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setSavingPay(false);
    }
  };

  const startEditPayment = (w) => {
    setTab('payments');
    setEditingWageId(w.id);
    setWorkerId(String(w.worker));
    setPayDate(w.date);
    setPayAmount(String(w.amount));
    setPayNotes(w.notes || '');
    setPayErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAddWorker = () => {
    setEditingWorkerId(null);
    setWName('');
    setWPhone('');
    setWRole('');
    setWDefaultWage('');
    setWNotes('');
    setWorkerErrors({});
    setWorkerModalOpen(true);
  };

  const openEditWorker = (w) => {
    setEditingWorkerId(w.id);
    setWName(w.name);
    setWPhone(w.phone || '');
    setWRole(w.role || '');
    setWDefaultWage(w.default_daily_wage !== null && w.default_daily_wage !== undefined ? String(w.default_daily_wage) : '');
    setWNotes(w.notes || '');
    setWorkerErrors({});
    setWorkerModalOpen(true);
  };

  const handleWorkerSubmit = async (e) => {
    e.preventDefault();
    if (!wName.trim()) {
      setWorkerErrors({ name: t.wages.errWorkerName });
      return;
    }
    setSavingWorker(true);
    try {
      const payload = {
        name: wName.trim(),
        phone: wPhone.trim(),
        role: wRole.trim(),
        default_daily_wage: wDefaultWage === '' ? null : Number(wDefaultWage).toFixed(2),
        notes: wNotes.trim(),
      };
      if (editingWorkerId) {
        await api.updateWorker(editingWorkerId, payload);
        notify(t.common.updatedSuccess, 'success');
      } else {
        await api.createWorker(payload);
        notify(t.common.savedSuccess, 'success');
      }
      setWorkerModalOpen(false);
      await loadWorkers();
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setSavingWorker(false);
    }
  };

  const handleToggleActive = async (w) => {
    try {
      await api.toggleWorkerActive(w.id);
      notify(t.common.updatedSuccess, 'success');
      await loadWorkers();
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    }
  };

  const openWorkerHistory = async (w) => {
    setHistoryWorker(w);
    setLoadingHistory(true);
    try {
      const res = await api.getWages({ worker: w.id });
      setWorkerPayments(res);
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleConfirmDeleteWage = async () => {
    if (!deleteWage) return;
    setDeleting(true);
    try {
      await api.deleteWage(deleteWage.id);
      notify(t.common.deletedSuccess, 'success');
      if (editingWageId === deleteWage.id) resetPaymentForm();
      setDeleteWage(null);
      await Promise.all([loadWages(), loadWorkers()]);
      if (historyWorker) {
        const res = await api.getWages({ worker: historyWorker.id });
        setWorkerPayments(res);
      }
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmDeleteWorker = async () => {
    if (!deleteWorker) return;
    setDeleting(true);
    try {
      await api.deleteWorker(deleteWorker.id);
      notify(t.common.deletedSuccess, 'success');
      setDeleteWorker(null);
      await loadWorkers();
    } catch (err) {
      if (err.data?.code === 'worker_has_payments') {
        notify(t.wages.workerHistoryProtected, 'error');
      } else {
        notify(err.message || t.common.errorGeneric, 'error');
      }
      setDeleteWorker(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.wages.title}</h1>
          <p className="page-subtitle">{t.wages.subtitle}</p>
        </div>
        {tab === 'payments' ? (
          <DatePickerBar date={selectedDate} onChange={onDateChange} />
        ) : (
          <button type="button" className="btn btn-primary" onClick={openAddWorker}>
            <UserPlus size={18} />
            {t.wages.addWorker}
          </button>
        )}
      </div>

      <div className="tabs" style={{ alignSelf: 'flex-start' }}>
        <button
          type="button"
          className={`tab-btn ${tab === 'payments' ? 'active' : ''}`}
          onClick={() => setTab('payments')}
        >
          {t.wages.tabPayments}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'workers' ? 'active' : ''}`}
          onClick={() => setTab('workers')}
        >
          {t.wages.tabWorkers} ({workers.length})
        </button>
      </div>

      {tab === 'payments' ? (
        <div className="two-col-asym">
          {/* Wage Entry Form */}
          <div className="card">
            <h2 className="card-title">
              <Users size={20} color="var(--primary)" />
              {editingWageId ? t.wages.editPayment : t.wages.recordPayment}
            </h2>

            {workers.length === 0 ? (
              <div className="empty-state">
                <p>{t.wages.noWorkersYet}</p>
                <button type="button" className="btn btn-primary" onClick={openAddWorker}>
                  <UserPlus size={18} />
                  {t.wages.addWorker}
                </button>
              </div>
            ) : (
              <form onSubmit={handlePaymentSubmit} className="form-grid" noValidate>
                <div className="field">
                  <label htmlFor="wage-worker">{t.wages.selectWorker} *</label>
                  <select
                    id="wage-worker"
                    className="select"
                    value={workerId}
                    onChange={(e) => handleWorkerSelect(e.target.value)}
                  >
                    <option value="">{t.wages.chooseWorker}</option>
                    {activeWorkers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                        {w.role ? ` (${w.role})` : ''}
                      </option>
                    ))}
                    {editingWageId &&
                      selectedWorkerObj &&
                      !selectedWorkerObj.is_active && (
                        <option value={selectedWorkerObj.id}>
                          {selectedWorkerObj.name} ({t.common.inactive})
                        </option>
                      )}
                  </select>
                  {payErrors.worker && <span className="field-error">{payErrors.worker}</span>}
                  {activeWorkers.length === 0 && !editingWageId && (
                    <span className="field-error">{t.wages.noActiveWorkers}</span>
                  )}
                </div>

                <div className="two-col" style={{ gap: 12 }}>
                  <div className="field">
                    <label htmlFor="wage-amount">{t.common.amount} ({currency}) *</label>
                    <input
                      id="wage-amount"
                      className="input input-big num"
                      type="number"
                      step="0.01"
                      min="0.01"
                      inputMode="decimal"
                      placeholder="0"
                      value={payAmount}
                      onChange={(e) => {
                        setPayAmount(e.target.value);
                        setPayErrors((prev) => ({ ...prev, amount: undefined }));
                      }}
                    />
                    {selectedWorkerObj?.default_daily_wage && (
                      <button
                        type="button"
                        className="chip"
                        style={{ alignSelf: 'flex-start' }}
                        onClick={() => setPayAmount(String(selectedWorkerObj.default_daily_wage))}
                      >
                        {t.wages.useDefault}: {formatCurrency(selectedWorkerObj.default_daily_wage, currency)}
                      </button>
                    )}
                    {payErrors.amount && <span className="field-error">{payErrors.amount}</span>}
                  </div>

                  <div className="field">
                    <label htmlFor="wage-date">{t.common.date} *</label>
                    <input
                      id="wage-date"
                      className="input"
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="wage-notes">{t.common.notes}</label>
                  <textarea
                    id="wage-notes"
                    className="textarea"
                    placeholder={t.wages.notesPlaceholder}
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                  />
                </div>

                <div className="btn-row">
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={savingPay}>
                    <Plus size={18} />
                    {editingWageId ? t.common.update : t.common.save}
                  </button>
                  {editingWageId && (
                    <button type="button" className="btn btn-secondary" onClick={resetPaymentForm}>
                      {t.common.cancel}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Payments List */}
          <div className="stack">
            <div className="stat-card" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div>
                <div className="stat-label">
                  {historyMode === 'day'
                    ? `${t.wages.dailyTotal} (${formatDisplayDate(selectedDate, lang)})`
                    : `${t.common.total} (${t.wages.allHistory})`}
                </div>
                <div className="stat-value num" style={{ marginTop: 4 }}>
                  {formatCurrency(wagesData.total_amount, currency)}
                </div>
              </div>
              <span className="badge badge-cat" style={{ fontSize: '0.9rem', padding: '6px 12px' }}>
                {wagesData.count} {wagesData.count === 1 ? t.common.entry : t.common.entries}
              </span>
            </div>

            <div className="card">
              <div className="tabs" style={{ marginBottom: 14 }}>
                <button
                  type="button"
                  className={`tab-btn ${historyMode === 'day' ? 'active' : ''}`}
                  onClick={() => setHistoryMode('day')}
                >
                  {t.wages.paymentsOnDate}
                </button>
                <button
                  type="button"
                  className={`tab-btn ${historyMode === 'all' ? 'active' : ''}`}
                  onClick={() => setHistoryMode('all')}
                >
                  {t.wages.allHistory}
                </button>
              </div>

              {loading ? (
                <div className="empty-state">{t.common.loading}</div>
              ) : wagesData.results.length === 0 ? (
                <div className="empty-state">{t.common.noData}</div>
              ) : (
                <div className="record-list">
                  {wagesData.results.map((w) => (
                    <div key={w.id} className="record-item">
                      <div className="record-main">
                        <div className="record-title">
                          <span>{w.worker_name}</span>
                          {w.worker_role && <span className="badge badge-cat">{w.worker_role}</span>}
                        </div>
                        <div className="record-meta">
                          {formatDisplayDate(w.date, lang)}
                          {w.notes ? ` · ${w.notes}` : ''}
                        </div>
                      </div>
                      <div className="record-right">
                        <span className="record-amount num">{formatCurrency(w.amount, currency)}</span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn-icon"
                            title={t.common.edit}
                            onClick={() => startEditPayment(w)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon danger"
                            title={t.common.delete}
                            onClick={() => setDeleteWage(w)}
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
      ) : (
        /* Workers Management Tab */
        <div className="card">
          {workers.length === 0 ? (
            <div className="empty-state">
              <p>{t.wages.noWorkersYet}</p>
              <button type="button" className="btn btn-primary" onClick={openAddWorker}>
                <UserPlus size={18} />
                {t.wages.addWorker}
              </button>
            </div>
          ) : (
            <div className="record-list">
              {workers.map((w) => (
                <div key={w.id} className={`record-item ${w.is_active ? '' : 'inactive'}`}>
                  <div className="record-main">
                    <div className="record-title">
                      <span>{w.name}</span>
                      {w.role && <span className="badge badge-cat">{w.role}</span>}
                      <span className={`badge ${w.is_active ? 'badge-match' : 'badge-no_record'}`}>
                        {w.is_active ? t.common.active : t.common.inactive}
                      </span>
                    </div>
                    <div className="record-meta" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
                      {w.phone && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Phone size={13} /> {w.phone}
                        </span>
                      )}
                      {w.default_daily_wage !== null && w.default_daily_wage !== undefined && (
                        <span>
                          {t.wages.useDefault}: <strong className="num">{formatCurrency(w.default_daily_wage, currency)}</strong>
                        </span>
                      )}
                      <span>
                        {t.wages.totalPaid}: <strong className="num">{formatCurrency(w.total_paid, currency)}</strong> ({w.payment_count})
                      </span>
                      {w.last_paid_date && (
                        <span>
                          {t.wages.lastPaid}: {formatDisplayDate(w.last_paid_date, lang)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="record-right" style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-soft"
                      onClick={() => openWorkerHistory(w)}
                    >
                      <History size={15} />
                      {t.wages.viewHistory}
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      title={t.common.edit}
                      onClick={() => openEditWorker(w)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      title={w.is_active ? t.wages.deactivate : t.wages.reactivate}
                      onClick={() => handleToggleActive(w)}
                    >
                      {w.is_active ? <UserX size={16} /> : <UserCheck size={16} />}
                    </button>
                    {w.payment_count === 0 && (
                      <button
                        type="button"
                        className="btn-icon danger"
                        title={t.common.delete}
                        onClick={() => setDeleteWorker(w)}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Worker Modal */}
      {workerModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>{editingWorkerId ? t.wages.editWorker : t.wages.addWorker}</h3>
              <button type="button" className="btn-icon" onClick={() => setWorkerModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleWorkerSubmit} className="form-grid" noValidate>
              <div className="field">
                <label htmlFor="w-name">{t.wages.workerName} *</label>
                <input
                  id="w-name"
                  className="input"
                  value={wName}
                  placeholder={t.wages.workerNamePlaceholder}
                  onChange={(e) => {
                    setWName(e.target.value);
                    setWorkerErrors({});
                  }}
                />
                {workerErrors.name && <span className="field-error">{workerErrors.name}</span>}
              </div>

              <div className="two-col" style={{ gap: 12 }}>
                <div className="field">
                  <label htmlFor="w-role">{t.wages.role}</label>
                  <input
                    id="w-role"
                    className="input"
                    value={wRole}
                    placeholder={t.wages.rolePlaceholder}
                    onChange={(e) => setWRole(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="w-phone">{t.wages.phone}</label>
                  <input
                    id="w-phone"
                    className="input"
                    type="tel"
                    value={wPhone}
                    placeholder="98XXXXXXXX"
                    onChange={(e) => setWPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="w-default">{t.wages.defaultWage}</label>
                <input
                  id="w-default"
                  className="input num"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="400"
                  value={wDefaultWage}
                  onChange={(e) => setWDefaultWage(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="w-notes">{t.common.notes}</label>
                <textarea
                  id="w-notes"
                  className="textarea"
                  value={wNotes}
                  onChange={(e) => setWNotes(e.target.value)}
                />
              </div>

              <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setWorkerModalOpen(false)}>
                  {t.common.cancel}
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingWorker}>
                  {editingWorkerId ? t.common.update : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Individual Worker Payment History Modal */}
      {historyWorker && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 600 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0 }}>{historyWorker.name}</h3>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {historyWorker.role || t.nav.wages} · {t.wages.totalPaid}:{' '}
                  <strong className="num">{formatCurrency(workerPayments.total_amount, currency)}</strong>
                </div>
              </div>
              <button type="button" className="btn-icon" onClick={() => setHistoryWorker(null)}>
                <X size={18} />
              </button>
            </div>
            {loadingHistory ? (
              <div className="empty-state">{t.common.loading}</div>
            ) : workerPayments.results.length === 0 ? (
              <div className="empty-state">{t.common.noData}</div>
            ) : (
              <div className="record-list">
                {workerPayments.results.map((p) => (
                  <div key={p.id} className="record-item">
                    <div className="record-main">
                      <div className="record-title">{formatDisplayDate(p.date, lang)}</div>
                      {p.notes && <div className="record-meta">{p.notes}</div>}
                    </div>
                    <div className="record-right">
                      <span className="record-amount num">{formatCurrency(p.amount, currency)}</span>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => {
                          setHistoryWorker(null);
                          startEditPayment(p);
                        }}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon danger"
                        onClick={() => setDeleteWage(p)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteWage)}
        title={t.wages.deleteWageTitle}
        message={
          deleteWage
            ? `${deleteWage.worker_name} — ${formatCurrency(deleteWage.amount, currency)} (${formatDisplayDate(deleteWage.date, lang)})`
            : ''
        }
        onConfirm={handleConfirmDeleteWage}
        onCancel={() => setDeleteWage(null)}
        loading={deleting}
      />

      <ConfirmDialog
        open={Boolean(deleteWorker)}
        title={t.wages.deleteWorkerTitle}
        message={deleteWorker ? deleteWorker.name : ''}
        onConfirm={handleConfirmDeleteWorker}
        onCancel={() => setDeleteWorker(null)}
        loading={deleting}
      />
    </div>
  );
}
