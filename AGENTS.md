# Architecture rules

- Use the existing shadcn sidebar, buttons, tabs and tables for admin navigation and dashboard UI; keep admin theme tokens scoped to `.admin-theme` so public pages retain their design.
- Admin dashboard charts are small hand-written SVG components in `src/components/admin/DashboardCharts.tsx`; do not add a chart library (keeps the admin bundle light).
- Dashboard aggregation logic lives in pure helpers such as `src/lib/enquiry-trends.ts` with a sibling test; `adminDashboard` only fetches rows and calls them.
- Every admin page starts with `AdminPageHeader` (`src/components/admin/AdminPageHeader.tsx`), and admin files use only shadcn tokens (primary, accent, muted, destructive, warning), never the public palette classes (gold, forest, cream) or uppercase/letter-spaced labels; keeps all admin screens matching the dashboard.
- The admin layout adds `admin-theme` to `document.body` while mounted, because dialogs, selects and menus render in portals outside the layout.
- `Footer` loads its own saved content with the `["page-content", "footer"]` query when no `content` prop is passed; pages render `<Footer />` bare.
- Trustpilot fields live in the footer page content but are edited only in Settings → Trustpilot through `saveTrustpilotSettings`, which patches the live content and any pending footer draft (`src/lib/trustpilot.ts`).
- Header Trustpilot branding shares the footer content query and saved profile URL so Settings controls both displays without duplicate requests or settings.
- Public CTAs use the shared Button safari variants; public layout refinements are scoped to `.site-header` and `.site-hero` to avoid changing the admin theme.
