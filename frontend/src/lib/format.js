export const formatPrice = (value) => `₹${Number(value).toLocaleString('en-IN')}`;

export const formatDate = (value) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
