import React from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';

export default function ToastContainer({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((item) => {
        const Icon =
          item.type === 'success' ? CheckCircle2 : item.type === 'error' ? XCircle : Info;
        return (
          <div key={item.id} className={`toast ${item.type}`}>
            <Icon size={18} style={{ flexShrink: 0 }} />
            <span>{item.message}</span>
          </div>
        );
      })}
    </div>
  );
}
