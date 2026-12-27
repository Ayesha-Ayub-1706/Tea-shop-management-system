export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function formatCurrency(value, symbol = '₹') {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: abs % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return num < 0 ? `−${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function formatSignedCurrency(value, symbol = '₹') {
  const num = Number(value || 0);
  if (num > 0) return `+${formatCurrency(num, symbol)}`;
  return formatCurrency(num, symbol);
}

export function formatDisplayDate(isoDate, lang = 'en') {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate, lang = 'en') {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatMonthYear(year, month, lang = 'en') {
  const dt = new Date(year, month - 1, 1);
  return dt.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export const CATEGORY_COLORS = {
  milk: '#D97706',
  tea_powder: '#6F3E1E',
  sugar: '#0284C7',
  other_supplies: '#15803D',
  misc: '#64748B',
};

export const QUICK_EXPENSE_SUGGESTIONS = {
  en: [
    { item_name: 'Fresh Milk', category: 'milk' },
    { item_name: 'Tea Powder (1kg)', category: 'tea_powder' },
    { item_name: 'Sugar (5kg)', category: 'sugar' },
    { item_name: 'Paper Cups', category: 'other_supplies' },
    { item_name: 'Ginger & Cardamom', category: 'other_supplies' },
    { item_name: 'Biscuits / Snacks', category: 'other_supplies' },
    { item_name: 'Gas / Cleaning', category: 'misc' },
  ],
  te: [
    { item_name: 'పాలు', category: 'milk' },
    { item_name: 'టీ పొడి (1కేజీ)', category: 'tea_powder' },
    { item_name: 'చక్కెర (5కేజీ)', category: 'sugar' },
    { item_name: 'పేపర్ కప్పులు', category: 'other_supplies' },
    { item_name: 'అల్లం & యాలకులు', category: 'other_supplies' },
    { item_name: 'బిస్కెట్లు / స్నాక్స్', category: 'other_supplies' },
    { item_name: 'గ్యాస్ / క్లీనింగ్', category: 'misc' },
  ],
};
