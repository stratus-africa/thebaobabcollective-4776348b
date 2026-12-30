import { createFileRoute, Outlet, Link, useRouterState, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { adminDashboard, type DashboardData } from "@/lib/dashboard.functions";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarInput,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  LayoutGrid,
  Mail,
  MessageSquare,
  Globe,
  Building,
  MapPin,
  Star,
  HelpCircle,
  FileText,
  Compass,
  Menu,
  LogOut,
  Settings,
  ExternalLink,
  Images,
  PanelsTopLeft,
  ChevronDown,
  Search,
  Plane,
} from "lucide-react";

type NavItem = {
  to: string;
  label: string;
  icon?: any;
  exact?: boolean;
  getBadge?: (data: DashboardData | undefined) => string | number | undefined;
  children?: NavItem[];
};

type NavGroup = { label: string; items: NavItem[] };

const groups: NavGroup[] = [
  {
    label: "Overview",
    items: [{ to: "/admin", label: "Dashboard", icon: LayoutGrid, exact: true }],
  },
  {
    label: "Inbox & Communication",
    items: [
      {
        to: "/admin/enquiries",
        label: "Enquiries",
        icon: MessageSquare,
        getBadge: (d) => d?.enquiries.new || undefined,
      },
      { to: "/admin/private-travel", label: "Private Travel Requests", icon: Plane },
      { to: "/admin/subscribers", label: "Subscribers", icon: Mail },
    ],
  },
  {
    label: "Website Content",
    items: [
      { to: "/admin/adventures", label: "Adventures", icon: Compass },
      { to: "/admin/content/destinations", label: "Destinations", icon: MapPin },
      { to: "/admin/content/lodges", label: "Lodges", icon: Building },
      {
        to: "/admin/journal",
        label: "Journal",
        icon: FileText,
        getBadge: (d) =>
          d?.journal.drafts
            ? `${d.journal.drafts} draft${d.journal.drafts === 1 ? "" : "s"}`
            : undefined,
      },
      { to: "/admin/content/testimonials", label: "Testimonials", icon: Star },
      { to: "/admin/content/faqs", label: "FAQs", icon: HelpCircle },
    ],
  },
  {
    label: "Website Configuration",
    items: [
      {
        to: "/admin/pages-hub",
        label: "Landing Pages",
        icon: PanelsTopLeft,
        children: [
          { to: "/admin/pages-hub/home", label: "Home" },
          { to: "/admin/pages-hub/about", label: "About" },
          { to: "/admin/pages-hub/adventures", label: "Adventures" },
          { to: "/admin/pages-hub/destinations", label: "Destinations" },
          { to: "/admin/pages-hub/lodges", label: "Partner Lodges" },
          { to: "/admin/pages/testimonials", label: "Testimonials Page" },
          { to: "/admin/pages/contact", label: "Contact Us" },
        ],
      },
      { to: "/admin/media", label: "Media Library", icon: Images },
      { to: "/admin/menu", label: "Menu & Navigation", icon: Menu },
      { to: "/admin/pages/seo", label: "SEO Management", icon: Globe },
      { to: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw redirect({ to: "/auth", search: { redirect: location.href } });
    const { data: role } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", u.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) throw redirect({ to: "/" });
  },
  component: AdminLayout,
});

function isItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.to;
  if (pathname === item.to) return true;
  if (
    item.to === "/admin/content/destinations" &&
    (pathname.startsWith("/admin/destinations") || pathname === "/admin/content/destinations")
  )
    return true;
  if (item.to === "/admin/adventures" && pathname.startsWith("/admin/adventures")) return true;
  return pathname.startsWith(item.to + "/");
}

function currentTitle(pathname: string) {
  for (const g of groups) {
    for (const i of g.items) {
      const child = i.children?.find((ch) => isItemActive(pathname, ch));
      if (child) return `${i.label} / ${child.label}`;
      if (!i.children && isItemActive(pathname, i)) return i.label;
    }
  }
  return "Dashboard";
}

const itemClass =
  "h-9 text-sidebar-foreground/90 data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-primary data-[active=true]:shadow-[inset_2px_0_0_var(--primary)]";

function AdminNavigation({
  pathname,
  countsData,
}: {
  pathname: string;
  countsData: DashboardData | undefined;
}) {
  const { setOpenMobile, setOpen, state, isMobile } = useSidebar();
  const { logoUrl } = useSiteSettings();
  const [query, setQuery] = useState("");
  const [openBranches, setOpenBranches] = useState<Record<string, boolean>>({});
  const term = query.trim().toLowerCase();
  const visibleGroups = useMemo(() => {
    if (!term) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items
          .map((item) => {
            if (item.label.toLowerCase().includes(term)) return item;
            const children = item.children?.filter((ch) => ch.label.toLowerCase().includes(term));
            return children?.length ? { ...item, children } : null;
          })
          .filter((item): item is NavItem => item !== null),
      }))
      .filter((g) => g.items.length > 0);
  }, [term]);
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <Sidebar collapsible="icon" className="admin-theme border-r border-sidebar-border">
      <SidebarHeader className="gap-3 p-4 group-data-[collapsible=icon]:p-2">
        <Link
          to="/admin"
          onClick={() => setOpenMobile(false)}
          aria-label="The Baobab Collective admin dashboard"
          className="flex h-16 items-center justify-center rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          {collapsed ? (
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
              B
            </span>
          ) : logoUrl ? (
            <img src={logoUrl} alt="The Baobab Collective" className="max-h-16 w-auto" />
          ) : (
            <span className="text-2xl font-extrabold tracking-tight">
              <span className="text-primary">B</span>AOBAB
            </span>
          )}
        </Link>
        <div className="relative group-data-[collapsible=icon]:hidden">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <SidebarInput
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search menu..."
            aria-label="Search menu"
            className="h-9 pl-8"
          />
        </div>
      </SidebarHeader>
      <SidebarContent className="gap-0 pb-4">
        {visibleGroups.length === 0 && (
          <p className="px-4 py-6 text-sm text-muted-foreground">No menu items match.</p>
        )}
        {visibleGroups.map((group) => (
          <SidebarGroup key={group.label} className="py-1.5">
            <SidebarGroupLabel className="text-[0.9rem] font-semibold text-muted-foreground">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  if (item.children) {
                    const branchActive = item.children.some((ch) => isItemActive(pathname, ch));
                    const branchOpen = term ? true : (openBranches[item.to] ?? branchActive);
                    return (
                      <Collapsible
                        key={item.to}
                        asChild
                        open={branchOpen}
                        onOpenChange={(v) => setOpenBranches((prev) => ({ ...prev, [item.to]: v }))}
                      >
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                              tooltip={item.label}
                              className={itemClass}
                              data-active={collapsed && branchActive ? "true" : undefined}
                              onClick={() => {
                                if (collapsed) setOpen(true);
                              }}
                            >
                              <Icon strokeWidth={1.7} />
                              <span>{item.label}</span>
                              <ChevronDown
                                className={`ml-auto transition-transform ${branchOpen ? "rotate-180" : ""}`}
                              />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {item.children.map((child) => {
                                const active = isItemActive(pathname, child);
                                return (
                                  <SidebarMenuSubItem key={child.to}>
                                    <SidebarMenuSubButton
                                      asChild
                                      isActive={active}
                                      className="h-8 data-[active=true]:font-medium data-[active=true]:text-primary"
                                    >
                                      <Link
                                        to={child.to as any}
                                        aria-current={active ? "page" : undefined}
                                        onClick={() => setOpenMobile(false)}
                                      >
                                        <span>{child.label}</span>
                                      </Link>
                                    </SidebarMenuSubButton>
                                  </SidebarMenuSubItem>
                                );
                              })}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    );
                  }
                  const active = isItemActive(pathname, item);
                  const count = item.getBadge?.(countsData);
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                        className={itemClass}
                      >
                        <Link
                          to={item.to as any}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setOpenMobile(false)}
                        >
                          <Icon strokeWidth={1.7} />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                      {count !== undefined && (
                        <SidebarMenuBadge className="rounded-full bg-sidebar-accent px-2 text-xs text-primary">
                          {count}
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}

function AdminLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [user, setUser] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const dashFn = useServerFn(adminDashboard);
  const { data: dashboardData } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => dashFn(),
    staleTime: 30_000,
  });
  // Dialogs and menus open outside the layout, so the admin look is applied to the whole page while it is open.
  useEffect(() => {
    document.body.classList.add("admin-theme");
    return () => document.body.classList.remove("admin-theme");
  }, []);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user?.email ?? null));
    try {
      setOpen(localStorage.getItem("admin-menu-collapsed") !== "1");
    } catch {
      /* Storage may be unavailable. */
    }
  }, []);
  const onOpenChange = (value: boolean) => {
    setOpen(value);
    try {
      localStorage.setItem("admin-menu-collapsed", value ? "0" : "1");
    } catch {
      /* Storage may be unavailable. */
    }
  };
  const signOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };
  return (
    <SidebarProvider open={open} onOpenChange={onOpenChange} className="admin-theme">
      <AdminNavigation pathname={pathname} countsData={dashboardData} />
      <SidebarInset className="min-w-0 bg-admin-canvas">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4 md:px-6">
          <SidebarTrigger aria-label="Toggle admin navigation" />
          <Separator orientation="vertical" className="h-5" />
          <span className="min-w-0 truncate text-sm text-muted-foreground">
            {currentTitle(pathname)}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/" target="_blank" rel="noopener noreferrer">
                <ExternalLink />
                <span className="hidden sm:inline">View website</span>
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Your account"
                  className="rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-primary font-semibold text-primary-foreground">
                      {(user?.[0] ?? "A").toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="admin-theme w-60">
                <DropdownMenuLabel>
                  <p>Administrator</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">
                    {user ?? "Account"}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/admin/settings">
                    <Settings />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div className="min-w-0 overflow-x-hidden p-4 md:p-6 lg:px-10 lg:py-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
