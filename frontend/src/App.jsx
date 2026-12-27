import React, { useCallback, useRef, useState } from 'react';
import Layout from './components/Layout';
import ToastContainer from './components/Toast';
import Dashboard from './pages/Dashboard';
import Expenses from './pages/Expenses';
import Sales from './pages/Sales';
import Wages from './pages/Wages';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import { todayISO } from './utils/format';

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(0);

  const notify = useCallback((message, type = 'info') => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const handleNavigate = (page) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Layout activePage={activePage} onNavigate={handleNavigate}>
      {activePage === 'dashboard' && (
        <Dashboard
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          onNavigate={handleNavigate}
        />
      )}
      {activePage === 'expenses' && (
        <Expenses
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          notify={notify}
        />
      )}
      {activePage === 'sales' && (
        <Sales
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          notify={notify}
        />
      )}
      {activePage === 'wages' && (
        <Wages
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          notify={notify}
        />
      )}
      {activePage === 'reports' && (
        <Reports
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          notify={notify}
        />
      )}
      {activePage === 'settings' && <Settings notify={notify} />}

      <ToastContainer toasts={toasts} />
    </Layout>
  );
}
