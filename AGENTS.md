# Architecture rules

- Use the existing shadcn sidebar, buttons, tabs and tables for admin navigation and dashboard UI; keep admin theme tokens scoped to `.admin-theme` so public pages retain their design.
- Admin dashboard charts are small hand-written SVG components in `src/components/admin/DashboardCharts.tsx`; do not add a chart library (keeps the admin bundle light).
- Dashboard aggregation lives in pure helpers (`src/lib/enquiry-trends.ts`, `dashboard-summary.ts`, `content-completeness.ts`) with sibling tests; `src/lib/dashboard.functions.ts` only fetches rows and calls them, and throws on a failed read so an error never shows as zero.
- Admin adventure data comes from `adventures_page_blocks.signatures`, which the public site renders; the old `adventures` table is unused and must not feed counts.
- Every adventure write goes through `changeAdventures` (`src/lib/adventures-store.server.ts`), which edits the latest list and refuses stale saves, because all adventures share one record; `getAdventuresPage` is public and returns published ones only.
- All admin content lists render `ContentManager` with the rules in `src/lib/content-items.ts`; completeness checklists live in `src/lib/content-completeness.ts` and also feed the dashboard, so figures agree.
- Unpublished pages are previewed through signed one-hour links (`src/lib/preview-link.server.ts`), so public pages never need a session to show drafts.
- Media files are deleted only through `adminDeleteUnusedMedia`, which checks every content source first; editors never delete files.
- Enquiry statuses, labels and counting rules live in `src/lib/enquiry-workflow.ts` (tested), server functions in `src/lib/enquiries.functions.ts`; `handled` is a historical status that is displayed but never assigned.
- Database triggers write `enquiry_events` history, `handled_at` and `enquiries.follow_up_on`; app code never sets them, so every writer (older published versions too) stays consistent.
- `email_send_log` is server-only: read it with `supabaseAdmin` after the admin check, because signed-in reads return no rows.
- Every admin page starts with `AdminPageHeader` (`src/components/admin/AdminPageHeader.tsx`), and admin files use only shadcn tokens (primary, accent, muted, destructive, warning), never the public palette classes (gold, forest, cream) or uppercase/letter-spaced labels; keeps all admin screens matching the dashboard.
- The admin layout adds `admin-theme` to `document.body` while mounted, because dialogs, selects and menus render in portals outside the layout.
- `Footer` loads its own saved content with the `["page-content", "footer"]` query when no `content` prop is passed; pages render `<Footer />` bare.
- Trustpilot fields live in the footer page content but are edited only in Settings → Trustpilot through `saveTrustpilotSettings`, which patches the live content and any pending footer draft (`src/lib/trustpilot.ts`).
- Header Trustpilot branding shares the footer content query and saved profile URL so Settings controls both displays without duplicate requests or settings.
- Public CTAs use the shared Button safari variants; public layout refinements are scoped to `.site-header` and `.site-hero` to avoid changing the admin theme.
