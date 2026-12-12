export const formatCurrency = (amount: number): string => {
  return `$${Number(amount).toFixed(2)}`;
};

export const formatDateTime = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const isEventPast = (isoString: string): boolean => {
  return new Date(isoString).getTime() <= Date.now();
};
