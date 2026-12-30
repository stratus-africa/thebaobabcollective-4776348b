/** Shown on a page opened through an administrator's preview link. */
export function PreviewNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-0 bottom-0 z-[60] bg-forest-dark px-4 py-3 text-center text-sm text-cream"
    >
      Preview only. This page may not be published yet. The link works for one hour.
    </p>
  );
}
