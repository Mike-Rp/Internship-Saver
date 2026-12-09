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
import { DEFAULT_PROGRESS, SEED, todayIso, type Application, type Status } from "./data";
import { SEED_NOTES, uid, type Note } from "./notes";

export type Route =
  | "landing"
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

export const APP_ROUTES: Route[] = ["dashboard", "applications", "notes", "settings"];
const ALL_ROUTES: Route[] = ["landing", "login", "access", ...APP_ROUTES];

export function originFrom(el: Element | null | undefined): Origin | undefined {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

interface Store {
  route: Route;
  navigate: (r: Route) => void;
  user: { name: string; email: string } | null;
  login: (email: string, name?: string) => void;
  logout: () => void;
  updateUser: (u: { name: string; email: string }) => void;
  apps: Application[];
  addApp: (a: Omit<Application, "id">) => void;
  updateApp: (id: string, patch: Partial<Application>) => void;
  deleteApp: (id: string) => void;
  setStatus: (id: string, status: Status) => void;
  goal: number;
  setGoal: (n: number) => void;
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
  dismissFollowUp: (id: string) => void;
  notes: Note[];
  addNote: (n: Omit<Note, "id" | "createdAt">) => string;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  duplicateNote: (id: string) => void;
  togglePin: (id: string) => void;
  noteForm: { open: boolean; id: string | null; origin?: Origin };
  openNoteForm: (id: string | null, origin?: Origin) => void;
  closeNoteForm: () => void;
  noteDetail: { open: boolean; id: string | null; origin?: Origin };
  openNoteDetail: (id: string, origin?: Origin) => void;
  closeNoteDetail: () => void;
}

const Ctx = createContext<Store | null>(null);

function readHash(): Route {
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
  const [user, setUser] = useState<Store["user"]>(() =>
    // Direct app links open the dummy profile for prototype previews.
    APP_ROUTES.includes(readHash())
      ? { name: "Mikha Reyes", email: "mikha@example.com" }
      : null,
  );
  const [route, setRoute] = useState<Route>(readHash);
  const [apps, setApps] = useState<Application[]>(SEED);
  const [goal, setGoal] = useState(20);
  const [themePref, setThemePrefState] = useState<ThemePref>(readTheme);
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [form, setForm] = useState<Store["form"]>({ open: false, id: null });
  const [detail, setDetail] = useState<Store["detail"]>({ open: false, id: null });
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [notes, setNotes] = useState<Note[]>(SEED_NOTES);
  const [noteForm, setNoteForm] = useState<Store["noteForm"]>({ open: false, id: null });
  const [noteDetail, setNoteDetail] = useState<Store["noteDetail"]>({ open: false, id: null });
  const toastId = useRef(0);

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
    return () => clearTimeout(t);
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

  // Guard app routes behind the dummy session.
  useEffect(() => {
    if (!user && APP_ROUTES.includes(route)) navigate("login");
  }, [user, route, navigate]);

  const toast = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const setThemePref = useCallback((t: ThemePref) => {
    try {
      localStorage.setItem("is-theme", t);
    } catch {
      // Theme switching still works when browser storage is unavailable.
    }
    setThemePrefState(t);
  }, []);

  const value = useMemo<Store>(
    () => ({
      route,
      navigate,
      user,
      login: (email, name) => {
        setUser({ name: name?.trim() || "Mikha Reyes", email });
        navigate("dashboard");
      },
      logout: () => {
        setUser(null);
        setForm({ open: false, id: null });
        setDetail({ open: false, id: null });
        setNoteForm({ open: false, id: null });
        setNoteDetail({ open: false, id: null });
        navigate("landing");
      },
      updateUser: (u) => setUser(u),
      apps,
      addApp: (a) => setApps((list) => [{ ...a, id: `n${uid()}` }, ...list]),
      updateApp: (id, patch) =>
        setApps((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x))),
      deleteApp: (id) => setApps((list) => list.filter((x) => x.id !== id)),
      setStatus: (id, status) =>
        setApps((list) =>
          list.map((x) =>
            x.id === id
              ? {
                  ...x,
                  status,
                  progress: DEFAULT_PROGRESS[status],
                  timeline: { ...x.timeline, [status]: x.timeline[status] ?? todayIso() },
                }
              : x,
          ),
        ),
      goal,
      setGoal,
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
      dismissed,
      dismissFollowUp: (id) => setDismissed((d) => [...d, id]),
      notes,
      addNote: (n) => {
        const id = `nt${uid()}`;
        setNotes((list) => [{ ...n, id, createdAt: Date.now() }, ...list]);
        return id;
      },
      updateNote: (id, patch) =>
        setNotes((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x))),
      deleteNote: (id) => setNotes((list) => list.filter((x) => x.id !== id)),
      duplicateNote: (id) =>
        setNotes((list) => {
          const src = list.find((x) => x.id === id);
          if (!src) return list;
          const copy: Note = {
            ...src,
            id: `nt${uid()}`,
            title: `${src.title} (copy)`,
            pinned: false,
            createdAt: Date.now(),
            links: src.links.map((l) => ({ ...l, id: uid() })),
          };
          return [copy, ...list];
        }),
      togglePin: (id) =>
        setNotes((list) => list.map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x))),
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
      goal,
      themePref,
      setThemePref,
      isDark,
      toasts,
      toast,
      form,
      detail,
      dismissed,
      notes,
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
