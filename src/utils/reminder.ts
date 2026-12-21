export function reminderTimestamp(iso: string) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(iso)) return NaN;
  const date = new Date(iso);
  // Reject dates the parser rolls into the following month.
  return date.getDate() === Number(iso.slice(8, 10)) ? date.getTime() : NaN;
}

export function formatReminder(iso: string) {
  return Number.isNaN(reminderTimestamp(iso)) ? iso : iso.slice(5).replace('-', '/').replace('T', ' ');
}

export function isReminderOverdue(iso: string, now: number | Date) {
  return reminderTimestamp(iso) < Number(now);
}
