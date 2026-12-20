// Sentiment metadata & highlight tags for RateProductPage

export const RATING_SENTIMENTS = {
  1: { label: 'Needs Work', short: 'Poor', color: '#dc2626', bg: '#fef2f2' },
  2: { label: 'Below Par', short: 'Fair', color: '#ea580c', bg: '#fff7ed' },
  3: { label: 'Solid Unit', short: 'Good', color: '#d97706', bg: '#fffbeb' },
  4: { label: 'Impressive', short: 'Great', color: '#059669', bg: '#ecfdf5' },
  5: { label: 'Exceptional', short: 'Peak', color: '#ff5722', bg: '#fff5f0' },
};

export const getSentimentMeta = (rating) =>
  RATING_SENTIMENTS[rating] || {
    label: 'Tap a star',
    short: 'Rate',
    color: '#6b7280',
    bg: '#f3f4f6',
  };

export const QUICK_HIGHLIGHT_TAGS = [
  'Build Quality',
  'Battery Life',
  'Easy Setup',
  'Smooth Motion',
  'Quiet Motors',
  'Value for Money',
];
