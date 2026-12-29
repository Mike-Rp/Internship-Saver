import { motion } from "motion/react";
import {
  Archive,
  LayoutDashboard,
  Layers,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  StickyNote,
} from "lucide-react";
import { Suspense, useState, type ReactNode } from "react";
import { originFrom, useMediaQuery, useStore, type Route } from "../lib/store";
import { cx, IconButton, Logo, LogoMark, spring, ThemeToggle } from "./ui";
import WorkspaceSkeleton from "./WorkspaceSkeleton";

const NAV: { route: Route; label: string; icon: typeof LayoutDashboard }[] = [
  { route: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { route: "applications", label: "Applications", icon: Layers },
  { route: "notes", label: "Notes", icon: StickyNote },
  { route: "archives", label: "Archive", icon: Archive },
  { route: "settings", label: "Settings", icon: Settings },
];

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className="flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#F4936F,#E8693F)] font-semibold text-white"
    >
      {initials}
    </span>
  );
}

function Sidebar() {
  const { route, navigate, openForm, user, logout } = useStore();
  const isLg = useMediaQuery("(min-width: 1024px)");
  const [pref, setPref] = useState<boolean | null>(null);
  const collapsed = pref ?? !isLg;
  const item =
    "press relative flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-[15px] font-medium";

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 248 }}
      transition={spring}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-card/60 p-3.5 md:flex"
    >
      <div className={cx("flex items-center", collapsed ? "flex-col gap-2" : "justify-between")}>
        <Logo compact={collapsed} onClick={() => navigate("dashboard")} />
        <IconButton
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setPref(!collapsed)}
          className="text-muted hover:text-fg"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-[18px]" strokeWidth={1.75} />
          ) : (
            <PanelLeftClose className="size-[18px]" strokeWidth={1.75} />
          )}
        </IconButton>
      </div>

      <nav className="mt-6 flex flex-col gap-1">
        {NAV.slice(0, -1).map((n) => (
          <NavItem
            key={n.route}
            {...n}
            active={route === n.route}
            collapsed={collapsed}
            onClick={() => navigate(n.route)}
          />
        ))}
        <button
          onClick={(e) => openForm(null, originFrom(e.currentTarget))}
          className={cx(
            item,
            "text-muted hover:bg-fg/5 hover:text-fg",
            collapsed && "justify-center px-0",
          )}
          title="Add application"
        >
          <span className="flex size-[22px] items-center justify-center rounded-[7px] bg-accent text-white">
            <Plus className="size-3.5" strokeWidth={2.5} />
          </span>
          {!collapsed && "Add Application"}
        </button>
        <NavItem
          {...NAV[NAV.length - 1]}
          active={route === "settings"}
          collapsed={collapsed}
          onClick={() => navigate("settings")}
        />
      </nav>

      <div className="mt-auto flex flex-col gap-2">
        <div
          className={cx(
            "flex items-center rounded-[12px]",
            collapsed ? "justify-center" : "justify-between pl-3",
          )}
        >
          {!collapsed && <span className="text-sm text-muted">Appearance</span>}
          <ThemeToggle />
        </div>
        <div
          className={cx(
            "flex items-center gap-2.5 rounded-[16px] border border-line bg-card p-2",
            collapsed && "flex-col",
          )}
        >
          <Avatar name={user?.name ?? "M"} />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
          )}
          <IconButton label="Log out" onClick={logout} className="size-10 text-muted hover:text-fg">
            <LogOut className="size-4" strokeWidth={1.75} />
          </IconButton>
        </div>
      </div>
    </motion.aside>
  );
}

function NavItem({
  label,
  icon: Icon,
  active,
  collapsed,
  onClick,
}: {
  label: string;
  icon: typeof LayoutDashboard;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      title={label}
      className={cx(
        "press relative flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-[15px] font-medium",
        active ? "text-fg" : "text-muted hover:bg-fg/5 hover:text-fg",
        collapsed && "justify-center px-0",
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          transition={spring}
          className="absolute inset-0 rounded-[12px] border border-line bg-card shadow-[0_1px_3px_rgb(0_0_0/0.06)]"
        />
      )}
      <Icon className={cx("relative size-[20px]", active && "text-accent")} strokeWidth={1.75} />
      {!collapsed && <span className="relative">{label}</span>}
    </button>
  );
}

function MobileTopBar() {
  const { user, navigate } = useStore();
  return (
    <header className="glass pt-safe sticky top-0 z-30 md:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <button
          onClick={() => navigate("dashboard")}
          className="press flex min-h-11 items-center gap-2"
        >
          <LogoMark size={28} />
          <span className="text-[15px] font-semibold tracking-[-0.02em]">Internship Saver</span>
        </button>
        <div className="flex items-center">
          <ThemeToggle />
          <button
            onClick={() => navigate("settings")}
            aria-label="Profile and settings"
            className="press flex size-11 items-center justify-center"
          >
            <Avatar name={user?.name ?? "M"} size={30} />
          </button>
        </div>
      </div>
      <div className="h-px bg-gradient-to-r from-transparent via-line to-transparent" />
    </header>
  );
}

function TabBar() {
  const { route, navigate, openForm } = useStore();
  const tab = (r: Route, label: string, Icon: typeof LayoutDashboard) => {
    const active = route === r;
    return (
      <button
        key={r}
        onClick={() => navigate(r)}
        aria-current={active ? "page" : undefined}
        className={cx(
          "press flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold tracking-[0.01em]",
          active ? "text-accent" : "text-fg/70",
        )}
      >
        <Icon className="size-[22px]" strokeWidth={active ? 2 : 1.75} />
        {label}
      </button>
    );
  };
  return (
    <nav
      aria-label="Primary"
      className="glass pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/70 md:hidden"
    >
      <div className="flex items-center px-2 pt-1.5 pb-1">
        {tab("dashboard", "Dashboard", LayoutDashboard)}
        {tab("applications", "Applications", Layers)}
        <div className="flex flex-1 shrink-0 justify-center">
          <button
            onClick={(e) => openForm(null, originFrom(e.currentTarget))}
            aria-label="Add application"
            className="press flex size-[52px] items-center justify-center rounded-full bg-accent text-white shadow-[0_8px_20px_-8px_rgb(232_105_63/0.9)] active:bg-accent-hover"
          >
            <Plus className="size-6" strokeWidth={2.25} />
          </button>
        </div>
        {tab("notes", "Notes", StickyNote)}
        {tab("archives", "Archive", Archive)}
        {tab("settings", "Settings", Settings)}
      </div>
    </nav>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { route } = useStore();
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+104px)] md:px-8 md:pt-10 md:pb-12">
          <Suspense fallback={<WorkspaceSkeleton embedded />}>
            <motion.div
              key={route}
              initial={{ y: 8 }}
              animate={{ y: 0 }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            >
              {children}
            </motion.div>
          </Suspense>
        </main>
      </div>
      <TabBar />
    </div>
  );
}
