import type { VisitRequest } from '@shared/protocol';

const VISITOR_KEY = 'fm_visitor';
const OWNER_KEY = 'fm_owner';
const PHONE_WIDTH_PX = 640;

/** Opening the site once with `?yo` leaves this browser out of the metrics for good, whatever its IP is. */
export const justExcluded = new URLSearchParams(location.search).has('yo');
if (justExcluded) {
  localStorage.setItem(OWNER_KEY, '1');
  localStorage.removeItem(VISITOR_KEY);
  history.replaceState({}, '', location.pathname);
}

/** A random id that says nothing about the person; null for the owner's browser. */
export const visitorId: string | null = (() => {
  if (localStorage.getItem(OWNER_KEY)) return null;
  const saved = localStorage.getItem(VISITOR_KEY);
  if (saved) return saved;
  const id = crypto.randomUUID();
  localStorage.setItem(VISITOR_KEY, id);
  return id;
})();

export function reportVisit(): void {
  if (!visitorId) return;
  const body: VisitRequest = { visitor: visitorId, mobile: innerWidth <= PHONE_WIDTH_PX };
  fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(
    () => undefined
  );
}
