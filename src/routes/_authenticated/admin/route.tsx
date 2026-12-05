import { createFileRoute, Outlet, Link, useRouterState, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { adminDashboard } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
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
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Mail,
  MessageSquare,
  Globe,
  Building,
  MapPin,
  Star,
  HelpCircle,
  FileText,
  Compass,
  BookOpen,
  Menu,
  LogOut,
  Home,
  Settings,
  ChevronsUpDown,
  ExternalLink,
  Map,
  Images,
} from "lucide-react";

type NavItem = {
  to: string;
  label: string;
  icon: any;
  exact?: boolean;
  getBadge?: (data: any) => string | number | undefined;
};

type NavGroup = { label: string; items: NavItem[] };

const groups: NavGroup[] = [
  {
    label: "Main",
    items: [
      { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      {
        to: "/admin/enquiries",
        label: "Enquiries",
        icon: MessageSquare,
        getBadge: (d) => (d?.unhandled_enquiries ? d.unhandled_enquiries : d?.enquiries),
      },
      {
        to: "/admin/subscribers",
        label: "Subscribers",
        icon: Mail,
        getBadge: (d) => (d?.subscribers ? d.subscribers : undefined),
      },
    ],
  },
  {
    label: "Content",
    items: [
      {
        to: "/admin/adventures",
        label: "Adventures",
        icon: Compass,
        getBadge: (d) => (d?.total_adventures ? d.total_adventures : undefined),
      },
      {
        to: "/admin/content/destinations",
        label: "Destinations",
        icon: MapPin,
        getBadge: (d) => (d?.total_destinations ? d.total_destinations : undefined),
      },
      {
        to: "/admin/content/lodges",
        label: "Lodges",
        icon: Building,
        getBadge: (d) => (d?.total_lodges ? d.total_lodges : undefined),
      },
      {
        to: "/admin/journal",
        label: "Journal",
        icon: FileText,
        getBadge: (d) =>
          d?.draft_articles
            ? `${d.draft_articles} draft${d.draft_articles === 1 ? "" : "s"}`
            : d?.total_journal
              ? d.total_journal
              : undefined,
      },
      {
        to: "/admin/content/testimonials",
        label: "Testimonials",
        icon: Star,
        getBadge: (d) => (d?.total_testimonials ? d.total_testimonials : undefined),
      },
      {
        to: "/admin/content/faqs",
        label: "FAQs",
        icon: HelpCircle,
        getBadge: (d) => (d?.total_faqs ? d.total_faqs : undefined),
      },
    ],
  },
  {
    label: "Landing Pages",
    items: [
      { to: "/admin/pages-hub/home", label: "Home", icon: Home },
      { to: "/admin/pages-hub/about", label: "About", icon: BookOpen },
      { to: "/admin/pages-hub/adventures", label: "Adventures", icon: Compass },
      { to: "/admin/pages-hub/destinations", label: "Destinations", icon: Map },
      { to: "/admin/pages-hub/lodges", label: "Partner Lodges", icon: Building },
      { to: "/admin/pages/testimonials", label: "Testimonials Page", icon: Star },
      { to: "/admin/pages/contact", label: "Contact Us", icon: Mail },
    ],
  },

  {
    label: "Site",
    items: [
      { to: "/admin/menu", label: "Menu & Navigation", icon: Menu },
      { to: "/admin/pages/seo", label: "Global SEO", icon: Globe },
      { to: "/admin/media", label: "Media Library", icon: Images },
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
      if (isItemActive(pathname, i)) return i.label;
    }
  }
  return "Dashboard";
}

function AdminNavigation({
  pathname,
  countsData,
  user,
  signOut,
}: {
  pathname: string;
  countsData: Awaited<ReturnType<typeof adminDashboard>> | undefined;
  user: string | null;
  signOut: () => Promise<void>;
}) {
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar collapsible="icon" className="admin-theme border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" tooltip="The Baobab Collective">
              <Link to="/admin" onClick={() => setOpenMobile(false)}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Compass className="size-5" />
                </span>
                <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                  <p className="truncate text-sm font-semibold">The Baobab Collective</p>
                  <p className="text-xs text-muted-foreground">Administration</p>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="gap-0 py-2">
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActive(pathname, item);
                  const count = item.getBadge?.(countsData);
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                        className="h-9 pr-12"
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
                        <SidebarMenuBadge className="text-muted-foreground">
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
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" tooltip="Your account">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted font-semibold">
                {(user?.[0] ?? "A").toUpperCase()}
              </span>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="text-sm font-medium">Administrator</p>
                <p className="truncate text-xs text-muted-foreground">{user ?? "Account"}</p>
              </div>
              <ChevronsUpDown className="ml-auto group-data-[collapsible=icon]:hidden" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="admin-theme w-60">
            <DropdownMenuLabel>My account</DropdownMenuLabel>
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
      </SidebarFooter>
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
      <AdminNavigation
        pathname={pathname}
        countsData={dashboardData}
        user={user}
        signOut={signOut}
      />
      <SidebarInset className="min-w-0 bg-admin-canvas">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background px-4 md:px-6">
          <SidebarTrigger aria-label="Toggle admin navigation" />
          <Separator orientation="vertical" className="h-5" />
          <span className="hidden text-sm text-muted-foreground sm:inline">Workspace</span>
          <span className="hidden text-muted-foreground sm:inline">/</span>
          <span className="truncate text-sm font-medium">{currentTitle(pathname)}</span>
          <Button variant="outline" size="sm" asChild className="ml-auto shrink-0">
            <Link to="/" target="_blank" rel="noopener noreferrer">
              <ExternalLink />
              <span className="hidden sm:inline">View website</span>
            </Link>
          </Button>
        </header>
        <div className="min-w-0 overflow-x-hidden p-4 md:p-6 lg:p-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
