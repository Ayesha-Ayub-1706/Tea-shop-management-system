import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Coins,
  IndianRupee,
  MinusCircle,
  Plus,
  Receipt,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import DatePickerBar from '../components/DatePickerBar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import {
  CATEGORY_COLORS,
  formatCurrency,
  formatDisplayDate,
  formatSignedCurrency,
} from '../utils/format';

export default function Dashboard({ selectedDate, onDateChange, onNavigate }) {
  const { t, lang, currency } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.dashboard(selectedDate);
      setData(res);
    } catch (err) {
      setError(err.message || t.common.connectionError);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, t.common.connectionError]);

  useEffect(() => {
    load();
  }, [load]);

  const status = data?.collection_status || 'no_record';
  const statusHint =
    status === 'match'
      ? t.status.matchHint
      : status === 'below'
      ? t.status.belowHint
      : status === 'above'
      ? t.status.aboveHint
      : t.status.noRecordHint;
  const StatusIcon =
    status === 'match' ? CheckCircle2 : status === 'no_record' ? MinusCircle : AlertCircle;

  const rem = Number(data?.estimated_remaining || 0);
  const diff = Number(data?.collection_difference || 0);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.dashboard.title}</h1>
          <p className="page-subtitle">
            {formatDisplayDate(selectedDate, lang)} · {t.dashboard.subtitle}
          </p>
        </div>
        <DatePickerBar date={selectedDate} onChange={onDateChange} />
      </div>

      {error && (
        <div className="status-banner below">
          <AlertCircle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div>{error}</div>
            <button type="button" className="btn btn-sm btn-secondary" style={{ marginTop: 8 }} onClick={load}>
              {t.common.retry}
            </button>
          </div>
        </div>
      )}

      {loading && !data ? (
        <div className="card empty-state">{t.common.loading}</div>
      ) : data ? (
        <>
          {/* Hero Card: Estimated Remaining Amount */}
          <div className={`hero-card ${rem < 0 ? 'negative' : ''}`}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div className="hero-label">{t.dashboard.estimatedRemaining}</div>
                <div className="hero-value num">{formatCurrency(rem, currency)}</div>
              </div>
              <div className="btn-row no-print">
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}
                  onClick={() => onNavigate('sales')}
                >
                  <IndianRupee size={16} />
                  {data.has_sales_record ? t.dashboard.editSalesBtn : t.dashboard.enterSalesBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: '#fff', color: 'var(--primary)' }}
                  onClick={() => onNavigate('expenses')}
                >
                  <Plus size={16} />
                  {t.dashboard.addExpense}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}
                  onClick={() => onNavigate('wages')}
                >
                  <Users size={16} />
                  {t.dashboard.recordWage}
                </button>
              </div>
            </div>
            <div className="hero-formula">
              <div>
                {t.dashboard.formulaNote}:{' '}
                <strong className="num">
                  {formatCurrency(data.total_collections, currency)} − {formatCurrency(data.total_expenses, currency)} − {formatCurrency(data.total_wages, currency)} = {formatCurrency(rem, currency)}
                </strong>
              </div>
              <div style={{ opacity: 0.85, marginTop: 4 }}>{t.dashboard.notProfitNote}</div>
            </div>
          </div>

          {/* Collection Status Banner */}
          <div className={`status-banner ${status}`}>
            <StatusIcon size={22} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                <span>{t.dashboard.collectionDiff}:</span>
                <span className="num">
                  {data.has_sales_record ? formatSignedCurrency(diff, currency) : '—'}
                </span>
                <StatusBadge status={status} />
              </div>
              <div style={{ marginTop: 4, fontSize: '0.9rem' }}>{statusHint}</div>
            </div>
          </div>

          {/* Key Financial Cards */}
          <div className="stats-grid">
            <StatCard
              label={t.dashboard.tokenSales}
              value={formatCurrency(data.token_machine_sales, currency)}
              icon={Coins}
              hint={data.has_sales_record ? formatDisplayDate(data.date, lang) : t.status.no_record}
            />
            <StatCard
              label={t.dashboard.cashCollected}
              value={formatCurrency(data.cash_collected, currency)}
              icon={Banknote}
              tone="success"
              hint={`${t.dashboard.totalCollections}: ${formatCurrency(data.total_collections, currency)}`}
            />
            <StatCard
              label={t.dashboard.upiCollected}
              value={formatCurrency(data.upi_collected, currency)}
              icon={Smartphone}
              tone="info"
              hint={`${t.dashboard.totalCollections}: ${formatCurrency(data.total_collections, currency)}`}
            />
            <StatCard
              label={t.dashboard.totalExpenses}
              value={formatCurrency(data.total_expenses, currency)}
              icon={Receipt}
              tone="warn"
              hint={`${data.expense_count} ${data.expense_count === 1 ? t.common.entry : t.common.entries}`}
            />
            <StatCard
              label={t.dashboard.totalWages}
              value={formatCurrency(data.total_wages, currency)}
              icon={Users}
              hint={`${data.wage_count} ${data.wage_count === 1 ? t.common.entry : t.common.entries}`}
            />
            <StatCard
              label={t.dashboard.collectionDiff}
              value={data.has_sales_record ? formatSignedCurrency(diff, currency) : '—'}
              icon={Wallet}
              tone={status === 'match' ? 'success' : status === 'no_record' ? 'default' : 'warn'}
              hint={t.status[status]}
            />
          </div>

          {/* Breakdown + Daily Activity */}
          <div className="two-col">
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 className="card-title" style={{ margin: 0 }}>{t.dashboard.expenseBreakdown}</h2>
                <button type="button" className="btn btn-sm btn-soft no-print" onClick={() => onNavigate('expenses')}>
                  {t.common.viewDetails}
                </button>
              </div>
              {data.total_expenses > 0 ? (
                <div className="stack" style={{ gap: 12 }}>
                  {data.expenses_by_category.map((cat) => (
                    <div key={cat.category} className="bar-row">
                      <div className="bar-top">
                        <span style={{ fontWeight: 600 }}>
                          {t.categories[cat.category] || cat.label}
                        </span>
                        <span className="num" style={{ fontWeight: 600 }}>
                          {formatCurrency(cat.total, currency)}{' '}
                          <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                            ({cat.percentage}%)
                          </span>
                        </span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${Math.max(cat.percentage, cat.total > 0 ? 3 : 0)}%`,
                            background: CATEGORY_COLORS[cat.category] || '#64748B',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">{t.dashboard.noExpensesDay}</div>
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 className="card-title" style={{ margin: 0 }}>{t.dashboard.recentWages}</h2>
                <button type="button" className="btn btn-sm btn-soft no-print" onClick={() => onNavigate('wages')}>
                  {t.common.viewDetails}
                </button>
              </div>
              {data.wages.length > 0 ? (
                <div className="record-list">
                  {data.wages.map((w) => (
                    <div key={w.id} className="record-item">
                      <div className="record-main">
                        <div className="record-title">{w.worker_name}</div>
                        <div className="record-meta">
                          {w.worker_role || t.nav.wages}
                          {w.notes ? ` · ${w.notes}` : ''}
                        </div>
                      </div>
                      <div className="record-amount num">{formatCurrency(w.amount, currency)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">{t.dashboard.noWagesDay}</div>
              )}
            </div>
          </div>

          {/* Detailed Expenses Today */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="card-title" style={{ margin: 0 }}>{t.dashboard.recentExpenses}</h2>
              <button type="button" className="btn btn-sm btn-primary no-print" onClick={() => onNavigate('expenses')}>
                <Plus size={16} />
                {t.dashboard.addExpense}
              </button>
            </div>
            {data.expenses.length > 0 ? (
              <div className="record-list">
                {data.expenses.map((exp) => (
                  <div key={exp.id} className="record-item">
                    <div className="record-main">
                      <div className="record-title">
                        <span>{exp.item_name}</span>
                        <span className="badge badge-cat">
                          {t.categories[exp.category] || exp.category_label}
                        </span>
                      </div>
                      {exp.notes && <div className="record-meta">{exp.notes}</div>}
                    </div>
                    <div className="record-amount num">{formatCurrency(exp.amount, currency)}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">{t.dashboard.noExpensesDay}</div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
