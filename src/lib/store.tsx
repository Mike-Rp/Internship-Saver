import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_PROGRESS,
  todayIso,
  timelineForStatus,
  type Application,
  type Status,
} from "./data";
import { uid, type Note } from "./notes";
import type { Session } from "@supabase/supabase-js";
import { database, supabase } from "./supabase";
import {
  clearImageCache,
  createApplicationFromNote,
  deleteRecord,
  errorMessage,
  loadWorkspace,
  refreshImageLinks,
  saveProfile,
  saveRecord,
  type Workspace,
} from "./workspace";

export type Route =
  | "landing"
  | "archive"
  | "archives"
  | "login"
  | "access"
  | "dashboard"
  | "applications"
  | "notes"
  | "settings";
export type ThemePref = "light" | "dark" | "system";
export interface Origin {
  x: number;
  y: number;
}
export interface Toast {
  id: number;
  message: string;
  tone: "success" | "neutral" | "danger";
}

export const APP_ROUTES: Route[] = ["dashboard", "applications", "notes", "archives", "settings"];
const ALL_ROUTES: Route[] = ["landing", "archive", "login", "access", ...APP_ROUTES];

export function originFrom(el: Element | null | undefined): Origin | undefined {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

interface Store {
  route: Route;
  navigate: (r: Route) => void;
  user: { name: string; email: string } | null;
  loading: boolean;
  loadError: string | null;
  retryLoad: () => void;
  saving: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, code: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateUser: (u: { name: string; email: string }) => Promise<boolean>;
  apps: Application[];
  addApp: (a: Omit<Application, "id">, noteId?: string) => Promise<boolean>;
  updateApp: (id: string, patch: Partial<Application>) => Promise<boolean>;
  deleteApp: (id: string) => Promise<boolean>;
  setStatus: (id: string, status: Status) => Promise<boolean>;
  goal: number;
  setGoal: (n: number) => Promise<boolean>;
  themePref: ThemePref;
  setThemePref: (t: ThemePref) => void;
  isDark: boolean;
  toggleTheme: () => void;
  toasts: Toast[];
  toast: (message: string, tone?: Toast["tone"]) => void;
  form: {
    open: boolean;
    id: string | null;
    origin?: Origin;
    prefill?: Partial<Application>;
    noteId?: string;
  };
  openForm: (
    id: string | null,
    origin?: Origin,
    extra?: { prefill?: Partial<Application>; noteId?: string },
  ) => void;
  closeForm: () => void;
  detail: { open: boolean; id: string | null; origin?: Origin };
  openDetail: (id: string, origin?: Origin) => void;
  closeDetail: () => void;
  dismissed: string[];
  dismissFollowUp: (id: string) => Promise<boolean>;
  notes: Note[];
  addNote: (n: Omit<Note, "id" | "createdAt">) => Promise<string | null>;
  updateNote: (id: string, patch: Partial<Note>) => Promise<boolean>;
  deleteNote: (id: string) => Promise<boolean>;
  duplicateNote: (id: string) => Promise<boolean>;
  togglePin: (id: string) => Promise<boolean>;
  noteForm: { open: boolean; id: string | null; origin?: Origin };
  openNoteForm: (id: string | null, origin?: Origin) => void;
  closeNoteForm: () => void;
  noteDetail: { open: boolean; id: string | null; origin?: Origin };
  openNoteDetail: (id: string, origin?: Origin) => void;
  closeNoteDetail: () => void;
}

const Ctx = createContext<Store | null>(null);

function readHash(): Route {
  if (window.location.hash.startsWith("#/archive?")) return "archive";
  const h = window.location.hash.replace("#/", "").replace("#", "") as Route;
  return ALL_ROUTES.includes(h) ? h : "landing";
}

function readTheme(): ThemePref {
  try {
    const saved = localStorage.getItem("is-theme");
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const workspaceRef = useRef<Workspace | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [route, setRoute] = useState<Route>(readHash);
  const [themePref, setThemePrefState] = useState<ThemePref>(readTheme);
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [form, setForm] = useState<Store["form"]>({ open: false, id: null });
  const [detail, setDetail] = useState<Store["detail"]>({ open: false, id: null });
  const [noteForm, setNoteForm] = useState<Store["noteForm"]>({ open: false, id: null });
  const [noteDetail, setNoteDetail] = useState<Store["noteDetail"]>({ open: false, id: null });
  const toastId = useRef(0);
  const toastTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(
    () => () => {
      toastTimers.current.forEach(clearTimeout);
      toastTimers.current.clear();
    },
    [],
  );

  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const isDark = themePref === "dark" || (themePref === "system" && systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("theme-transition");
    root.classList.toggle("dark", isDark);
    const t = setTimeout(() => root.classList.remove("theme-transition"), 360);
    return () => {
      clearTimeout(t);
      root.classList.remove("theme-transition");
    };
  }, [isDark]);

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = useCallback((r: Route) => {
    if (window.location.hash !== `#/${r}`) window.location.hash = `/${r}`;
    setRoute(r);
    window.scrollTo({ top: 0 });
  }, []);

  // Resolve the real session before redirecting protected routes.
  useEffect(() => {
    if (!authLoading && !session && APP_ROUTES.includes(route)) navigate("login");
    if (!authLoading && session && (route === "login" || route === "access")) navigate("dashboard");
  }, [session, authLoading, route, navigate]);

  const toast = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    const timer = setTimeout(() => {
      toastTimers.current.delete(timer);
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 2800);
    toastTimers.current.add(timer);
  }, []);

  const setThemePref = useCallback((t: ThemePref) => {
    try {
      localStorage.setItem("is-theme", t);
    } catch {
      // Theme switching still works when browser storage is unavailable.
    }
    setThemePrefState(t);
  }, []);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== "is-theme" && event.key !== null) return;
      try {
        if (event.storageArea && event.storageArea !== localStorage) return;
      } catch {
        return;
      }
      const saved = event.key === null ? null : event.newValue;
      setThemePrefState(saved === "light" || saved === "dark" ? saved : "system");
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const commit = useCallback((next: Workspace) => {
    if (sessionRef.current?.user.id !== next.ownerId) return;
    workspaceRef.current = next;
    setWorkspace(next);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      const changed = sessionRef.current?.user.id !== next?.user.id;
      sessionRef.current = next;
      setSession(next);
      setAuthLoading(false);
      if (changed) {
        workspaceRef.current = null;
        setWorkspace(null);
        setLoadError(null);
        clearImageCache();
        setForm({ open: false, id: null });
        setDetail({ open: false, id: null });
        setNoteForm({ open: false, id: null });
        setNoteDetail({ open: false, id: null });
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const ownerId = session?.user.id;
  useEffect(() => {
    if (!ownerId) return;
    let cancelled = false;
    setDataLoading(true);
    setLoadError(null);
    loadWorkspace(ownerId)
      .then((next) => {
        if (!cancelled) commit(next);
      })
      .catch(() => {
        if (!cancelled)
          setLoadError("We couldn't load your workspace. Check your connection and try again.");
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ownerId, reload, commit]);

  // Renew private links without unmounting an open form or overwriting newer edits.
  useEffect(() => {
    if (!ownerId) return;
    const renew = () => {
      const current = workspaceRef.current;
      if (pending || !current || current.ownerId !== ownerId) return;
      refreshImageLinks(current)
        .then((next) => {
          if (workspaceRef.current === current) commit(next);
        })
        .catch(() => {
          /* Retry on the next focus or scheduled refresh. */
        });
    };
    const timer = setInterval(renew, 45 * 60 * 1000);
    window.addEventListener("focus", renew);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", renew);
    };
  }, [ownerId, pending, commit]);

  useEffect(() => {
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);

  const perform = useCallback(
    async <T,>(task: (current: Workspace) => Promise<T>): Promise<T | null> => {
      const expectedOwner = sessionRef.current?.user.id;
      if (!expectedOwner || workspaceRef.current?.ownerId !== expectedOwner) {
        toast("Your workspace is still loading. Please try again.", "danger");
        return null;
      }
      setPending((n) => n + 1);
      const operation = queue.current.then(async () => {
        if (
          sessionRef.current?.user.id !== expectedOwner ||
          workspaceRef.current?.ownerId !== expectedOwner
        )
          return null;
        try {
          const result = await task(workspaceRef.current);
          return sessionRef.current?.user.id === expectedOwner ? result : null;
        } catch (error) {
          if (sessionRef.current?.user.id === expectedOwner)
            toast("Not saved: " + errorMessage(error), "danger");
          return null;
        }
      });
      queue.current = operation;
      try {
        return await operation;
      } finally {
        setPending((n) => n - 1);
      }
    },
    [toast],
  );

  const updateApplication = useCallback(
    async (id: string, patch: Partial<Application>) => {
      return (
        (await perform(async (current) => {
          const item = current.apps.find((a) => a.id === id);
          if (!item) throw new Error("This application no longer exists. Refresh your workspace.");
          const updated = { ...item, ...patch, id };
          updated.timeline = timelineForStatus(
            updated.timeline,
            updated.status,
            updated.status !== item.status ? todayIso() : undefined,
          );
          const saved = await saveRecord("applications", updated, current.ownerId);
          commit({ ...current, apps: current.apps.map((a) => (a.id === id ? saved : a)) });
          return true;
        })) === true
      );
    },
    [perform, commit],
  );

  const updateNoteRecord = useCallback(
    async (id: string, patch: Partial<Note>) => {
      return (
        (await perform(async (current) => {
          const item = current.notes.find((n) => n.id === id);
          if (!item) throw new Error("This note no longer exists. Refresh your workspace.");
          const saved = await saveRecord(
            "notes",
            { ...item, ...patch, id, createdAt: item.createdAt },
            current.ownerId,
          );
          commit({ ...current, notes: current.notes.map((n) => (n.id === id ? saved : n)) });
          return true;
        })) === true
      );
    },
    [perform, commit],
  );

  const active = workspace?.ownerId === ownerId ? workspace : null;
  const user = session
    ? {
        name:
          active?.profile.name ||
          session.user.user_metadata.name ||
          session.user.email?.split("@")[0] ||
          "Student",
        email: session.user.email ?? "",
      }
    : null;
  const apps = active?.apps ?? [];
  const notes = active?.notes ?? [];
  const goal = active?.profile.goal ?? 20;
  const dismissed = active?.profile.dismissed ?? [];

  const value = useMemo<Store>(
    () => ({
      route,
      navigate,
      user,
      apps,
      notes,
      goal,
      dismissed,
      loading: authLoading || (!!session && (!active || dataLoading)),
      loadError,
      retryLoad: () => setReload((n) => n + 1),
      saving: pending > 0,
      login: async (email, password) => {
        const { error } = await database().auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        navigate("dashboard");
      },
      register: async (email, password, name, code) => {
        const { data, error } = await database().auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { name: name.trim(), access_code: code.trim().toUpperCase() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (data.session) navigate("dashboard");
        return !!data.session;
      },
      logout: async () => {
        const { error } = await database().auth.signOut();
        if (error) {
          toast("Could not log out. Please try again.", "danger");
          return;
        }
        navigate("landing");
      },
      updateUser: async (u) =>
        (await perform(async (current) => {
          if (u.email.trim() !== sessionRef.current?.user.email) {
            const { error } = await database().auth.updateUser({ email: u.email.trim() });
            if (error) throw error;
            toast("Check your email to confirm the new address.", "neutral");
          }
          const profile = await saveProfile(current.ownerId, { name: u.name.trim() });
          commit({ ...current, profile });
          return true;
        })) === true,
      addApp: async (app, noteId) =>
        (await perform(async (current) => {
          const item = { ...app, id: crypto.randomUUID() };
          const saved = noteId
            ? await createApplicationFromNote(item, noteId, current.ownerId)
            : await saveRecord("applications", item, current.ownerId, true);
          const notes = noteId
            ? current.notes.map((note) =>
                note.id === noteId ? { ...note, status: "applied" as const } : note,
              )
            : current.notes;
          commit({ ...current, apps: [saved, ...current.apps], notes });
          return true;
        })) === true,
      updateApp: updateApplication,
      deleteApp: async (id) =>
        (await perform(async (current) => {
          await deleteRecord("applications", id, current.ownerId);
          commit({ ...current, apps: current.apps.filter((a) => a.id !== id) });
          return true;
        })) === true,
      setStatus: async (id, status) =>
        (await perform(async (current) => {
          const item = current.apps.find((a) => a.id === id);
          if (!item) throw new Error("This application no longer exists.");
          if (item.status === status) return true;
          const saved = await saveRecord(
            "applications",
            {
              ...item,
              status,
              progress: DEFAULT_PROGRESS[status],
              timeline: timelineForStatus(item.timeline, status, todayIso()),
            },
            current.ownerId,
          );
          commit({ ...current, apps: current.apps.map((a) => (a.id === id ? saved : a)) });
          return true;
        })) === true,
      setGoal: async (n) => {
        if (!Number.isFinite(n)) return false;
        return (
          (await perform(async (current) => {
            const profile = await saveProfile(current.ownerId, {
              goal: Math.max(5, Math.min(60, Math.round(n))),
            });
            commit({ ...current, profile });
            return true;
          })) === true
        );
      },
      dismissFollowUp: async (id) =>
        (await perform(async (current) => {
          const profile = await saveProfile(current.ownerId, {
            dismissed: [...new Set([...current.profile.dismissed, id])],
          });
          commit({ ...current, profile });
          return true;
        })) === true,
      addNote: async (note) =>
        perform(async (current) => {
          const saved = await saveRecord(
            "notes",
            { ...note, id: crypto.randomUUID(), createdAt: Date.now() },
            current.ownerId,
            true,
          );
          commit({ ...current, notes: [saved, ...current.notes] });
          return saved.id;
        }),
      updateNote: updateNoteRecord,
      deleteNote: async (id) =>
        (await perform(async (current) => {
          await deleteRecord("notes", id, current.ownerId);
          commit({ ...current, notes: current.notes.filter((n) => n.id !== id) });
          return true;
        })) === true,
      duplicateNote: async (id) =>
        (await perform(async (current) => {
          const source = current.notes.find((n) => n.id === id);
          if (!source) throw new Error("This note no longer exists.");
          const copy = await saveRecord(
            "notes",
            {
              ...source,
              id: crypto.randomUUID(),
              title: source.title + " (copy)",
              pinned: false,
              createdAt: Date.now(),
              links: source.links.map((l) => ({ ...l, id: uid() })),
            },
            current.ownerId,
            true,
          );
          commit({ ...current, notes: [copy, ...current.notes] });
          return true;
        })) === true,
      togglePin: async (id) =>
        (await perform(async (current) => {
          const item = current.notes.find((n) => n.id === id);
          if (!item) throw new Error("This note no longer exists.");
          const saved = await saveRecord(
            "notes",
            { ...item, pinned: !item.pinned },
            current.ownerId,
          );
          commit({ ...current, notes: current.notes.map((n) => (n.id === id ? saved : n)) });
          return true;
        })) === true,
      themePref,
      setThemePref,
      isDark,
      toggleTheme: () => setThemePref(isDark ? "light" : "dark"),
      toasts,
      toast,
      form,
      openForm: (id, origin, extra) => setForm({ open: true, id, origin, ...extra }),
      closeForm: () => setForm((f) => ({ ...f, open: false })),
      detail,
      openDetail: (id, origin) => setDetail({ open: true, id, origin }),
      closeDetail: () => setDetail((d) => ({ ...d, open: false })),
      noteForm,
      openNoteForm: (id, origin) => setNoteForm({ open: true, id, origin }),
      closeNoteForm: () => setNoteForm((f) => ({ ...f, open: false })),
      noteDetail,
      openNoteDetail: (id, origin) => setNoteDetail({ open: true, id, origin }),
      closeNoteDetail: () => setNoteDetail((d) => ({ ...d, open: false })),
    }),
    [
      route,
      navigate,
      user,
      apps,
      notes,
      goal,
      dismissed,
      authLoading,
      session,
      active,
      dataLoading,
      loadError,
      pending,
      perform,
      commit,
      updateApplication,
      updateNoteRecord,
      themePref,
      setThemePref,
      isDark,
      toasts,
      toast,
      form,
      detail,
      noteForm,
      noteDetail,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}

export function useMediaQuery(q: string) {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

export function useIsMobile() {
  return useMediaQuery("(max-width: 767px)");
}
