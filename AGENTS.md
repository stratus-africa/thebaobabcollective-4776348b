# Architecture rules

- Use the existing shadcn sidebar, buttons, tabs and tables for admin navigation and dashboard UI; keep admin theme tokens scoped to `.admin-theme` so public pages retain their design.
- Admin dashboard charts are small hand-written SVG components in `src/components/admin/DashboardCharts.tsx`; do not add a chart library (keeps the admin bundle light).
- Dashboard aggregation logic lives in pure helpers such as `src/lib/enquiry-trends.ts` with a sibling test; `adminDashboard` only fetches rows and calls them.
