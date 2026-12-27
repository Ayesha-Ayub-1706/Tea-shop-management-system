import React from 'react';
import { AlertCircle, CheckCircle2, MinusCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function StatusBadge({ status }) {
  const { t } = useLanguage();
  const safeStatus = status || 'no_record';
  const Icon =
    safeStatus === 'match'
      ? CheckCircle2
      : safeStatus === 'no_record'
      ? MinusCircle
      : AlertCircle;

  return (
    <span className={`badge badge-${safeStatus}`}>
      <Icon size={14} />
      {t.status[safeStatus] || safeStatus}
    </span>
  );
}
