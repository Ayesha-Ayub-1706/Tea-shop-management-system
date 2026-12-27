import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Printer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import DatePickerBar from '../components/DatePickerBar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import {
  CATEGORY_COLORS,
  formatCurrency,
  formatDisplayDate,
  formatMonthYear,
  formatShortDate,
  formatSignedCurrency,
  shiftDate,
} from '../utils/format';

export default function Reports({ selectedDate, onDateChange, notify }) {
  const { t, lang, currency } = useLanguage();
  const [tab, setTab] = useState('weekly'); // daily | weekly | monthly | expenses | workers | comparison
  const [hideEmpty, setHideEmpty] = useState(true);

  const [yearMonth, setYearMonth] = useState(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return { year: y, month: m };
  });

  const [dailyData, setDailyData] = useState(null);
  const [rangeData, setRangeData] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [workerHistory, setWorkerHistory] = useState({ results: [], total_amount: 0 });
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'daily') {
        const res = await api.getDailyReport({ date: selectedDate });
        setDailyData(res);
      } else if (tab === 'monthly') {
        const res = await api.getMonthlyReport(yearMonth.year, yearMonth.month);
        setRangeData(res);
      } else {
        // weekly, expenses, workers, comparison use weekly or monthly range; default to weekly
        const res = await api.getWeeklyReport(selectedDate);
        setRangeData(res);
      }
    } catch (err) {
      notify(err.message || t.common.errorGeneric, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, selectedDate, yearMonth.year, yearMonth.month, notify, t.common.errorGeneric]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    api
      .getWorkers(true)
      .then((res) => {
        const list = Array.isArray(res) ? res : res.results || [];
        setWorkers(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedWorkerId) return;
    api
      .getWages({ worker: selectedWorkerId })
      .then((res) => setWorkerHistory(res))
      .catch(() => {});
  }, [selectedWorkerId]);

  const shiftMonth = (delta) => {
    setYearMonth((prev) => {
      let m = prev.month + delta;
      let y = prev.year;
      if (m < 1) {
        m = 12;
        y -= 1;
      } else if (m > 12) {
        m = 1;
        y += 1;
      }
      return { year: y, month: m };
    });
  };

  const totals = rangeData?.totals;
  const visibleDays = (rangeData?.days || []).filter((d) =>
    hideEmpty ? d.has_activity : true
  );

  const chartData = (rangeData?.days || [])
    .filter((d) => d.has_sales_record || d.total_expenses > 0 || d.total_wages > 0)
    .map((d) => ({
      name: formatShortDate(d.date, lang),
      [t.reports.tokenSales]: d.token_machine_sales,
      [t.reports.collections]: d.total_collections,
      [t.reports.expenses]: d.total_expenses,
      [t.reports.wages]: d.total_wages,
    }));

  const reportTabs = [
    { id: 'daily', label: t.reports.tabDaily },
    { id: 'weekly', label: t.reports.tabWeekly },
    { id: 'monthly', label: t.reports.tabMonthly },
    { id: 'expenses', label: t.reports.tabExpenses },
    { id: 'workers', label: t.reports.tabWorkers },
    { id: 'comparison', label: t.reports.tabComparison },
  ];

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.reports.title}</h1>
          <p className="page-subtitle">{t.reports.subtitle}</p>
        </div>
        <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()}>
          <Printer size={18} />
          {t.common.print}
        </button>
      </div>

      {/* Tabs */}
      <div className="tabs no-print">
        {reportTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tab-btn ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Date / Week / Month Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        {tab === 'monthly' ? (
          <div className="date-bar">
            <button type="button" className="btn-icon" aria-label={t.reports.prevMonth} onClick={() => shiftMonth(-1)}>
              <ChevronLeft size={18} />
            </button>
            <strong style={{ minWidth: 160, textAlign: 'center' }}>
              {formatMonthYear(yearMonth.year, yearMonth.month, lang)}
            </strong>
            <button type="button" className="btn-icon" aria-label={t.reports.nextMonth} onClick={() => shiftMonth(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        ) : tab === 'daily' ? (
          <DatePickerBar date={selectedDate} onChange={onDateChange} />
        ) : (
          <div className="date-bar">
            <button
              type="button"
              className="btn-icon"
              aria-label={t.reports.prevWeek}
              onClick={() => onDateChange(shiftDate(selectedDate, -7))}
            >
              <ChevronLeft size={18} />
            </button>
            <strong style={{ padding: '0 8px' }}>
              {rangeData
                ? `${formatShortDate(rangeData.start_date, lang)} – ${formatShortDate(rangeData.end_date, lang)}`
                : t.reports.weekRange}
            </strong>
            <button
              type="button"
              className="btn-icon"
              aria-label={t.reports.nextWeek}
              onClick={() => onDateChange(shiftDate(selectedDate, 7))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {(tab === 'weekly' || tab === 'monthly') && (
          <button
            type="button"
            className="btn btn-sm btn-secondary no-print"
            onClick={() => setHideEmpty((v) => !v)}
          >
            {hideEmpty ? t.reports.showAllDays : t.reports.hideEmptyDays}
          </button>
        )}
      </div>

      {/* Disclaimer */}
      <div className="status-banner info">
        <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>{t.reports.notProfitReminder}</div>
      </div>

      {loading ? (
        <div className="card empty-state">{t.common.loading}</div>
      ) : tab === 'daily' && dailyData ? (
        /* DAILY VIEW */
        <div className="stack">
          <div className="stats-grid">
            <StatCard label={t.reports.tokenSales} value={formatCurrency(dailyData.token_machine_sales, currency)} />
            <StatCard label={t.reports.cash} value={formatCurrency(dailyData.cash_collected, currency)} tone="success" />
            <StatCard label={t.reports.upi} value={formatCurrency(dailyData.upi_collected, currency)} tone="info" />
            <StatCard label={t.reports.expenses} value={formatCurrency(dailyData.total_expenses, currency)} tone="warn" />
            <StatCard label={t.reports.wages} value={formatCurrency(dailyData.total_wages, currency)} />
            <StatCard
              label={t.reports.remaining}
              value={formatCurrency(dailyData.estimated_remaining, currency)}
              hint={`${t.reports.diff}: ${dailyData.has_sales_record ? formatSignedCurrency(dailyData.collection_difference, currency) : '—'}`}
              tone={dailyData.estimated_remaining >= 0 ? 'success' : 'danger'}
            />
          </div>

          <div className="two-col">
            <div className="card">
              <h2 className="card-title">{t.dashboard.recentExpenses}</h2>
              {dailyData.expenses.length === 0 ? (
                <div className="empty-state">{t.dashboard.noExpensesDay}</div>
              ) : (
                <div className="record-list">
                  {dailyData.expenses.map((e) => (
                    <div key={e.id} className="record-item">
                      <div className="record-main">
                        <div className="record-title">
                          {e.item_name}
                          <span className="badge badge-cat">{t.categories[e.category] || e.category_label}</span>
                        </div>
                        {e.notes && <div className="record-meta">{e.notes}</div>}
                      </div>
                      <strong className="num">{formatCurrency(e.amount, currency)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <h2 className="card-title">{t.dashboard.recentWages}</h2>
              {dailyData.wages.length === 0 ? (
                <div className="empty-state">{t.dashboard.noWagesDay}</div>
              ) : (
                <div className="record-list">
                  {dailyData.wages.map((w) => (
                    <div key={w.id} className="record-item">
                      <div className="record-main">
                        <div className="record-title">{w.worker_name}</div>
                        {w.notes && <div className="record-meta">{w.notes}</div>}
                      </div>
                      <strong className="num">{formatCurrency(w.amount, currency)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : rangeData && totals ? (
        /* RANGE VIEWS */
        <div className="stack">
          <div className="stats-grid-4">
            <StatCard
              label={t.reports.tokenSales}
              value={formatCurrency(totals.token_machine_sales, currency)}
              hint={`${totals.days_with_sales} ${t.reports.daysWithSales}`}
            />
            <StatCard
              label={t.reports.collections}
              value={formatCurrency(totals.total_collections, currency)}
              tone="success"
              hint={`${t.reports.cash}: ${formatCurrency(totals.cash_collected, currency)} · ${t.reports.upi}: ${formatCurrency(totals.upi_collected, currency)}`}
            />
            <StatCard
              label={`${t.reports.expenses} + ${t.reports.wages}`}
              value={formatCurrency(totals.total_expenses + totals.total_wages, currency)}
              tone="warn"
              hint={`${t.reports.expenses}: ${formatCurrency(totals.total_expenses, currency)} · ${t.reports.wages}: ${formatCurrency(totals.total_wages, currency)}`}
            />
            <StatCard
              label={t.reports.remaining}
              value={formatCurrency(totals.estimated_remaining, currency)}
              tone={totals.estimated_remaining >= 0 ? 'info' : 'danger'}
              hint={`${t.reports.diff}: ${formatSignedCurrency(totals.collection_difference, currency)}`}
            />
          </div>

          {(tab === 'weekly' || tab === 'monthly') && (
            <div className="card">
              <h2 className="card-title">{t.reports.dailySummaryTable}</h2>
              {visibleDays.length === 0 ? (
                <div className="empty-state">{t.common.noData}</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t.common.date}</th>
                        <th className="right">{t.reports.tokenSales}</th>
                        <th className="right">{t.reports.collections}</th>
                        <th className="right">{t.reports.diff}</th>
                        <th className="right">{t.reports.expenses}</th>
                        <th className="right">{t.reports.wages}</th>
                        <th className="right">{t.reports.remaining}</th>
                        <th>{t.reports.status}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleDays.map((d) => (
                        <tr
                          key={d.date}
                          className={!d.has_activity ? 'row-muted' : undefined}
                        >
                          <td style={{ fontWeight: 600 }}>{formatDisplayDate(d.date, lang)}</td>
                          <td className="right num">{formatCurrency(d.token_machine_sales, currency)}</td>
                          <td className="right num">{formatCurrency(d.total_collections, currency)}</td>
                          <td className="right num">
                            {d.has_sales_record ? formatSignedCurrency(d.collection_difference, currency) : '—'}
                          </td>
                          <td className="right num">{formatCurrency(d.total_expenses, currency)}</td>
                          <td className="right num">{formatCurrency(d.total_wages, currency)}</td>
                          <td className="right num" style={{ fontWeight: 600 }}>
                            {formatCurrency(d.estimated_remaining, currency)}
                          </td>
                          <td>
                            <StatusBadge status={d.collection_status} />
                          </td>
                        </tr>
                      ))}
                      <tr className="row-total">
                        <td>{t.common.total}</td>
                        <td className="right num">{formatCurrency(totals.token_machine_sales, currency)}</td>
                        <td className="right num">{formatCurrency(totals.total_collections, currency)}</td>
                        <td className="right num">{formatSignedCurrency(totals.collection_difference, currency)}</td>
                        <td className="right num">{formatCurrency(totals.total_expenses, currency)}</td>
                        <td className="right num">{formatCurrency(totals.total_wages, currency)}</td>
                        <td className="right num">{formatCurrency(totals.estimated_remaining, currency)}</td>
                        <td>
                          <StatusBadge status={totals.collection_status} />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {(tab === 'weekly' || tab === 'monthly' || tab === 'comparison') && (
            <div className="card">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <h2 className="card-title" style={{ margin: 0 }}>{t.reports.salesVsCollectionsChart}</h2>
                <div className="btn-row">
                  <span className="badge badge-match">{t.reports.daysMatched}: {totals.days_matched}</span>
                  <span className="badge badge-below">{t.reports.daysDiff}: {totals.days_differed}</span>
                </div>
              </div>
              {chartData.length === 0 ? (
                <div className="empty-state">{t.common.noData}</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6DCD0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6B5748' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#6B5748' }} />
                      <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                      <Legend />
                      <Bar dataKey={t.reports.tokenSales} fill="#6F3E1E" radius={[6, 6, 0, 0]} />
                      <Bar dataKey={t.reports.collections} fill="#15803D" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {(tab === 'expenses' || tab === 'weekly' || tab === 'monthly') && (
            <div className="card">
              <h2 className="card-title">{t.reports.categorySummary}</h2>
              {totals.total_expenses === 0 ? (
                <div className="empty-state">{t.common.noData}</div>
              ) : (
                <div className="stack" style={{ gap: 12 }}>
                  {rangeData.expenses_by_category.map((cat) => (
                    <div key={cat.category} className="bar-row">
                      <div className="bar-top">
                        <span style={{ fontWeight: 600 }}>
                          {t.categories[cat.category] || cat.label}{' '}
                          <span style={{ color: 'var(--text-soft)', fontWeight: 400 }}>
                            ({cat.count} {cat.count === 1 ? t.common.entry : t.common.entries})
                          </span>
                        </span>
                        <span className="num" style={{ fontWeight: 700 }}>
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
              )}
            </div>
          )}

          {(tab === 'workers' || tab === 'weekly' || tab === 'monthly') && (
            <div className="card">
              <h2 className="card-title">{t.reports.workerSummary}</h2>
              {rangeData.wages_by_worker.length === 0 ? (
                <div className="empty-state">{t.common.noData}</div>
              ) : (
                <div className="record-list">
                  {rangeData.wages_by_worker.map((w) => (
                    <div key={w.worker_id} className="record-item">
                      <div className="record-main">
                        <div className="record-title">
                          <span>{w.worker_name}</span>
                          {w.worker_role && <span className="badge badge-cat">{w.worker_role}</span>}
                        </div>
                        <div className="record-meta">
                          {w.count} {w.count === 1 ? t.common.entry : t.common.entries}
                        </div>
                      </div>
                      <strong className="record-amount num">{formatCurrency(w.total, currency)}</strong>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'workers' && (
                <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
                  <div className="field" style={{ maxWidth: 360, marginBottom: 14 }}>
                    <label htmlFor="report-worker-select">{t.reports.selectWorkerPrompt}</label>
                    <select
                      id="report-worker-select"
                      className="select"
                      value={selectedWorkerId}
                      onChange={(e) => setSelectedWorkerId(e.target.value)}
                    >
                      <option value="">{t.wages.chooseWorker}</option>
                      {workers.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({t.wages.totalPaid}: {formatCurrency(w.total_paid, currency)})
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedWorkerId && (
                    workerHistory.results.length === 0 ? (
                      <div className="empty-state">{t.common.noData}</div>
                    ) : (
                      <div className="record-list">
                        {workerHistory.results.map((p) => (
                          <div key={p.id} className="record-item">
                            <div className="record-main">
                              <div className="record-title">{formatDisplayDate(p.date, lang)}</div>
                              {p.notes && <div className="record-meta">{p.notes}</div>}
                            </div>
                            <strong className="num">{formatCurrency(p.amount, currency)}</strong>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'comparison' && (
            <div className="card">
              <h2 className="card-title">{t.reports.tabComparison}</h2>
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
                    </tr>
                  </thead>
                  <tbody>
                    {rangeData.days.map((d) => (
                      <tr key={d.date} className={!d.has_sales_record ? 'row-muted' : undefined}>
                        <td style={{ fontWeight: 600 }}>{formatDisplayDate(d.date, lang)}</td>
                        <td className="right num">{formatCurrency(d.token_machine_sales, currency)}</td>
                        <td className="right num">{formatCurrency(d.cash_collected, currency)}</td>
                        <td className="right num">{formatCurrency(d.upi_collected, currency)}</td>
                        <td className="right num">{formatCurrency(d.total_collections, currency)}</td>
                        <td className="right num">
                          {d.has_sales_record ? formatSignedCurrency(d.collection_difference, currency) : '—'}
                        </td>
                        <td>
                          <StatusBadge status={d.collection_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
