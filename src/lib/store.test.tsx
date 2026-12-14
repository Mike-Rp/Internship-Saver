// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Application } from "./data";
import { SEED_NOTES } from "./notes";
import type { Workspace } from "./workspace";
import { StoreProvider, useStore } from "./store";

const mocks = vi.hoisted(() => ({
  listener: null as null | ((event: string, session: unknown) => void),
  load: vi.fn(),
  save: vi.fn(),
  profile: vi.fn(),
  move: vi.fn(),
  remove: vi.fn(),
  authUpdate: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("./supabase", () => {
  const client = {
    auth: {
      updateUser: mocks.authUpdate,
      onAuthStateChange: (listener: typeof mocks.listener) => {
        mocks.listener = listener;
        listener?.("INITIAL_SESSION", null);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      signOut: async () => {
        mocks.listener?.("SIGNED_OUT", null);
        return { error: null };
      },
    },
  };
  return { supabase: client, database: () => client };
});
vi.mock("./workspace", () => ({
  loadWorkspace: mocks.load,
  saveRecord: mocks.save,
  saveProfile: mocks.profile,
  createApplicationFromNote: mocks.move,
  deleteRecord: mocks.remove,
  refreshImageLinks: mocks.refresh,
  clearImageCache: vi.fn(),
  errorMessage: (error: Error) => error.message,
}));

let store: ReturnType<typeof useStore>;
function Probe() {
  store = useStore();
  return null;
}
function session(id: string) {
  return { user: { id, email: `${id}@example.com`, user_metadata: {} } };
}
function empty(id: string): Workspace {
  return { ownerId: id, profile: { id, name: id, goal: 20, dismissed: [] }, apps: [], notes: [] };
}
const application: Omit<Application, "id"> = {
  company: "Test company",
  role: "Intern",
  setup: "remote",
  location: "",
  platform: "other",
  dateApplied: "2026-12-09",
  status: "applied",
  progress: 30,
  notes: "",
  images: [],
  timeline: {},
};
async function signIn(id: string) {
  act(() => mocks.listener?.("SIGNED_IN", session(id)));
  await waitFor(() => expect(store.loading).toBe(false));
}

beforeEach(() => {
  vi.clearAllMocks();
  window.location.hash = "#/dashboard";
  window.scrollTo = vi.fn();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  mocks.load.mockImplementation(async (id: string) => empty(id));
  mocks.save.mockImplementation(async (_table: string, item: Application) => item);
  mocks.profile.mockImplementation(async (id: string, patch: object) => ({
    ...empty(id).profile,
    ...patch,
  }));
  mocks.move.mockImplementation(async (item: Application) => item);
  mocks.authUpdate.mockResolvedValue({ error: null });
  mocks.refresh.mockImplementation(async (value: Workspace) => value);
  render(
    <StoreProvider>
      <Probe />
    </StoreProvider>,
  );
});
afterEach(cleanup);

describe("saved workspace", () => {
  it("does not overwrite a newer edit with a delayed background image refresh", async () => {
    mocks.load.mockResolvedValue({ ...empty("alice"), apps: [{ ...application, id: "one", images: ["old-image"] }] });
    await signIn("alice");
    let finish!: () => void;
    mocks.refresh.mockImplementationOnce((current: Workspace) => new Promise<Workspace>((resolve) => {
      finish = () => resolve({ ...current, apps: current.apps.map((app) => ({ ...app, images: ["renewed-image"] })) });
    }));
    act(() => window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    await act(async () => { await store.updateApp("one", { company: "Newer company" }); });
    await act(async () => { finish(); });
    expect(store.apps[0]).toMatchObject({ company: "Newer company", images: ["old-image"] });
  });

  it("skips background refresh while saving and resumes after the write completes", async () => {
    mocks.load.mockResolvedValue({ ...empty("alice"), apps: [{ ...application, id: "one" }] });
    await signIn("alice");
    let finish!: () => void, result!: Promise<boolean>;
    mocks.save.mockImplementationOnce((_table: string, item: Application) => new Promise<Application>((resolve) => {
      finish = () => resolve(item);
    }));
    act(() => { result = store.updateApp("one", { company: "Saved company" }); });
    await waitFor(() => expect(store.saving).toBe(true));
    act(() => window.dispatchEvent(new Event("focus")));
    expect(mocks.refresh).not.toHaveBeenCalled();
    await act(async () => { finish(); await result; });
    mocks.refresh.mockImplementationOnce(async (current: Workspace) => ({ ...current,
      apps: current.apps.map((app) => ({ ...app, images: ["fresh-image"] })) }));
    await act(async () => { window.dispatchEvent(new Event("focus")); });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(store.apps[0]).toMatchObject({ company: "Saved company", images: ["fresh-image"] });
  });

  it("keeps existing images after a renewal failure and retries on the next focus", async () => {
    mocks.load.mockResolvedValue({ ...empty("alice"), apps: [{ ...application, id: "one", images: ["current-image"] }] });
    await signIn("alice");
    mocks.refresh.mockRejectedValueOnce(new Error("signing unavailable"));
    await act(async () => { window.dispatchEvent(new Event("focus")); });
    expect(store.apps[0].images).toEqual(["current-image"]);
    expect(store.loadError).toBeNull();
    expect(store.toasts).toEqual([]);
    await act(async () => { window.dispatchEvent(new Event("focus")); });
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });
  it("updates a profile name without resubmitting an unchanged email address", async () => {
    await signIn("alice");
    await act(async () => { expect(await store.updateUser({ name: " Alice Updated ", email: " alice@example.com " })).toBe(true); });
    expect(mocks.authUpdate).not.toHaveBeenCalled();
    expect(mocks.profile).toHaveBeenCalledWith("alice", { name: "Alice Updated" });
    expect(store.user?.name).toBe("Alice Updated");
  });

  it("requests email confirmation before saving the profile name", async () => {
    await signIn("alice");
    await act(async () => { expect(await store.updateUser({ name: " Alice Updated ", email: " new@example.com " })).toBe(true); });
    expect(mocks.authUpdate).toHaveBeenCalledExactlyOnceWith({ email: "new@example.com" });
    expect(mocks.profile).toHaveBeenCalledWith("alice", { name: "Alice Updated" });
    expect(mocks.authUpdate.mock.invocationCallOrder[0]).toBeLessThan(mocks.profile.mock.invocationCallOrder[0]);
    expect(store.toasts).toContainEqual(expect.objectContaining({ tone: "neutral",
      message: "Check your email to confirm the new address." }));
    expect(store.user?.email).toBe("alice@example.com");
  });

  it("keeps the existing profile when an email update is rejected and permits retry", async () => {
    await signIn("alice");
    mocks.authUpdate.mockResolvedValueOnce({ error: new Error("email rejected") });
    await act(async () => { expect(await store.updateUser({ name: "New name", email: "new@example.com" })).toBe(false); });
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(store.user?.name).toBe("alice");
    await act(async () => { expect(await store.updateUser({ name: "New name", email: "new@example.com" })).toBe(true); });
    expect(store.user?.name).toBe("New name");
  });
  it("keeps loaded records, drafts, and navigation during same-account token refresh", async () => {
    mocks.load.mockResolvedValue({ ...empty("alice"), apps: [{ ...application, id: "one" }] });
    await signIn("alice");
    act(() => {
      store.navigate("notes");
      store.openForm("one");
      store.openDetail("one");
      store.openNoteForm(null);
      mocks.listener?.("TOKEN_REFRESHED", session("alice"));
    });
    expect(store.route).toBe("notes");
    expect(store.apps[0].id).toBe("one");
    expect(store.form).toMatchObject({ open: true, id: "one" });
    expect(store.detail).toMatchObject({ open: true, id: "one" });
    expect(store.noteForm.open).toBe(true);
    expect(mocks.load).toHaveBeenCalledTimes(1);
  });

  it("clears every private surface when the signed-in owner changes", async () => {
    await signIn("alice");
    act(() => {
      store.openForm("app"); store.openDetail("app");
      store.openNoteForm("note"); store.openNoteDetail("note");
    });
    await signIn("bob");
    for (const surface of [store.form, store.detail, store.noteForm, store.noteDetail])
      expect(surface).toMatchObject({ open: false, id: null });
    expect(store.user?.email).toBe("bob@example.com");
  });

  it("handles unknown hash routes and redirects signed-in users away from account pages", async () => {
    act(() => {
      window.location.hash = "#/unknown-page";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(store.route).toBe("landing");
    await signIn("alice");
    act(() => {
      window.location.hash = "#/access";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    await waitFor(() => expect(store.route).toBe("dashboard"));
  });
  it("continues queued edits after failure using the last confirmed record", async () => {
    mocks.load.mockResolvedValue({ ...empty("alice"), apps: [{ ...application, id: "one" }] });
    await signIn("alice");
    mocks.save.mockRejectedValueOnce(new Error("first write failed"));
    await act(async () => {
      expect(await Promise.all([
        store.updateApp("one", { company: "Unconfirmed company" }),
        store.updateApp("one", { role: "Confirmed role" }),
      ])).toEqual([false, true]);
    });
    expect(store.apps[0]).toMatchObject({ company: application.company, role: "Confirmed role" });
    expect(store.saving).toBe(false);
  });

  it("drops queued writes captured for an account that is no longer active", async () => {
    await signIn("alice");
    let finish!: () => void;
    mocks.save.mockImplementationOnce((_table: string, item: Application) =>
      new Promise<Application>((resolve) => { finish = () => resolve(item); }),
    );
    let first!: Promise<boolean>, queued!: Promise<boolean>;
    act(() => { first = store.addApp(application); queued = store.addApp(application); });
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    await signIn("bob");
    await act(async () => { finish(); expect(await Promise.all([first, queued])).toEqual([false, false]); });
    expect(mocks.save).toHaveBeenCalledTimes(1);
    expect(store.apps).toEqual([]);
    expect(store.user?.email).toBe("bob@example.com");
    expect(store.saving).toBe(false);
  });

  it("warns before unload only while a write remains pending", async () => {
    await signIn("alice");
    const idle = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(idle);
    expect(idle.defaultPrevented).toBe(false);
    let finish!: () => void, result!: Promise<boolean>;
    mocks.save.mockImplementationOnce((_table: string, item: Application) =>
      new Promise<Application>((resolve) => { finish = () => resolve(item); }),
    );
    act(() => { result = store.addApp(application); });
    await waitFor(() => expect(store.saving).toBe(true));
    const pending = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(pending);
    expect(pending.defaultPrevented).toBe(true);
    await act(async () => { finish(); await result; });
    const saved = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(saved);
    expect(saved.defaultPrevented).toBe(false);
  });
  it("publishes a converted application and source-note status only after the transaction succeeds", async () => {
    const source = { ...SEED_NOTES[0], id: "source", status: "toapply" as const };
    const other = { ...source, id: "other" };
    mocks.load.mockResolvedValue({ ...empty("alice"), notes: [source, other] });
    await signIn("alice");
    let finish!: () => void;
    mocks.move.mockImplementationOnce((item: Application) => new Promise<Application>((resolve) => {
      finish = () => resolve(item);
    }));
    let result!: Promise<boolean>;
    act(() => { result = store.addApp(application, "source"); });
    await waitFor(() => expect(mocks.move).toHaveBeenCalledTimes(1));
    expect(store.apps).toEqual([]);
    expect(store.notes).toEqual([source, other]);
    expect(store.saving).toBe(true);
    await act(async () => { finish(); expect(await result).toBe(true); });
    expect(store.apps).toHaveLength(1);
    expect(store.notes).toEqual([{ ...source, status: "applied" }, other]);
    expect(mocks.move).toHaveBeenCalledWith(expect.objectContaining(application), "source", "alice");
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("preserves both collections after a failed conversion and supports a complete retry", async () => {
    const source = { ...SEED_NOTES[0], id: "source", status: "toapply" as const };
    mocks.load.mockResolvedValue({ ...empty("alice"), notes: [source] });
    await signIn("alice");
    mocks.move.mockRejectedValueOnce(new Error("transaction failed"));
    await act(async () => { expect(await store.addApp(application, "source")).toBe(false); });
    expect(store.apps).toEqual([]);
    expect(store.notes).toEqual([source]);
    await act(async () => { expect(await store.addApp(application, "source")).toBe(true); });
    expect(store.apps).toHaveLength(1);
    expect(store.notes[0].status).toBe("applied");
    expect(mocks.move).toHaveBeenCalledTimes(2);
    expect(store.saving).toBe(false);
  });
  it("duplicates a note with independent identity and links while sharing attachment references", async () => {
    const source = { ...SEED_NOTES[0], id: "source", pinned: true, createdAt: 1,
      images: ["https://signed.example/shared"],
      links: [{ id: "old-link", url: "https://example.com", label: "Job" }],
    };
    mocks.load.mockResolvedValue({ ...empty("alice"), notes: [source] });
    await signIn("alice");
    await act(async () => { expect(await store.duplicateNote("source")).toBe(true); });
    const [copy, original] = store.notes;
    expect(copy.id).not.toBe(source.id);
    expect(copy.createdAt).toBeGreaterThan(source.createdAt);
    expect(copy).toMatchObject({ title: source.title + " (copy)", pinned: false, images: source.images });
    expect(copy.links[0]).toMatchObject({ url: source.links[0].url, label: "Job" });
    expect(copy.links[0].id).not.toBe(source.links[0].id);
    expect(copy.links[0]).not.toBe(source.links[0]);
    expect(original).toEqual(source);
    expect(mocks.save).toHaveBeenCalledWith("notes", copy, "alice", true);
  });

  it("keeps notes intact on failed pin, duplicate, and delete operations", async () => {
    const source = { ...SEED_NOTES[0], id: "source", pinned: false };
    mocks.load.mockResolvedValue({ ...empty("alice"), notes: [source] });
    await signIn("alice");
    mocks.save.mockRejectedValue(new Error("offline"));
    mocks.remove.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      expect(await store.togglePin("source")).toBe(false);
      expect(await store.duplicateNote("source")).toBe(false);
      expect(await store.deleteNote("source")).toBe(false);
    });
    expect(store.notes).toEqual([source]);
    expect(store.saving).toBe(false);
  });

  it("serializes pin toggles and removes only the selected note after confirmed deletion", async () => {
    const source = { ...SEED_NOTES[0], id: "source", pinned: false };
    const other = { ...source, id: "other" };
    mocks.load.mockResolvedValue({ ...empty("alice"), notes: [source, other] });
    await signIn("alice");
    await act(async () => {
      await Promise.all([store.togglePin("source"), store.togglePin("source")]);
      expect(await store.deleteNote("source")).toBe(true);
    });
    expect(mocks.save.mock.calls.map((call) => call[1].pinned)).toEqual([true, false]);
    expect(mocks.remove).toHaveBeenCalledWith("notes", "source", "alice");
    expect(store.notes).toEqual([other]);
  });

  it("rejects edits, pinning, and duplication of missing notes without persistence", async () => {
    await signIn("alice");
    await act(async () => {
      expect(await store.updateNote("missing", { title: "Edit" })).toBe(false);
      expect(await store.togglePin("missing")).toBe(false);
      expect(await store.duplicateNote("missing")).toBe(false);
    });
    expect(mocks.save).not.toHaveBeenCalled();
    expect(store.notes).toEqual([]);
  });
  it("synchronizes theme preferences changed in another browser tab", () => {
    act(() =>
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "is-theme",
          newValue: "dark",
          storageArea: localStorage,
        }),
      ),
    );
    expect(store.themePref).toBe("dark");
    expect(store.isDark).toBe(true);
    act(() =>
      window.dispatchEvent(new StorageEvent("storage", { key: null, storageArea: localStorage })),
    );
    expect(store.themePref).toBe("system");
    expect(store.isDark).toBe(false);
  });
  it("rejects nonfinite monthly goals and persists whole-number targets", async () => {
    await signIn("alice");
    await act(async () => {
      expect(await store.setGoal(NaN)).toBe(false);
      expect(await store.setGoal(Infinity)).toBe(false);
    });
    expect(mocks.profile).not.toHaveBeenCalled();
    await act(async () => {
      expect(await store.setGoal(12.8)).toBe(true);
    });
    expect(store.goal).toBe(13);
  });
  it("does not reset manual progress or write again when selecting the current status", async () => {
    mocks.load.mockResolvedValue({
      ...empty("alice"),
      apps: [{ ...application, id: "one", status: "applied", progress: 72 }],
    });
    await signIn("alice");
    await act(async () => {
      expect(await store.setStatus("one", "applied")).toBe(true);
    });
    expect(store.apps[0].progress).toBe(72);
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("preserves note identity and creation time during edits", async () => {
    const note = { ...SEED_NOTES[0], id: "one", createdAt: 123 };
    mocks.load.mockResolvedValue({ ...empty("alice"), notes: [note] });
    await signIn("alice");
    await act(async () => {
      await store.updateNote("one", { id: "spoof", createdAt: 999, title: "Updated" });
    });
    expect(store.notes[0]).toMatchObject({ id: "one", createdAt: 123, title: "Updated" });
  });
  it("does not bypass login for direct app links", async () => {
    await waitFor(() => expect(store.route).toBe("login"));
    expect(store.user).toBeNull();
    expect(store.apps).toEqual([]);
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it("loads an account's saved records instead of demo seeds", async () => {
    mocks.load.mockResolvedValue({ ...empty("alice"), apps: [{ ...application, id: "saved" }] });
    await signIn("alice");
    expect(store.apps.map((item) => item.id)).toEqual(["saved"]);
    expect(store.notes).toEqual([]);
  });

  it("waits for the database before reporting success", async () => {
    await signIn("alice");
    let resolve!: (app: Application) => void;
    mocks.save.mockImplementation(
      (_table: string, item: Application) =>
        new Promise<Application>((done) => {
          resolve = () => done(item);
        }),
    );
    let result!: Promise<boolean>;
    act(() => {
      result = store.addApp(application);
    });
    await waitFor(() => expect(store.saving).toBe(true));
    expect(store.apps).toHaveLength(0);
    await act(async () => {
      resolve({ ...application, id: "unused" });
      expect(await result).toBe(true);
    });
    expect(store.apps).toHaveLength(1);
    expect(store.saving).toBe(false);
  });

  it("preserves state and returns failure when a write fails", async () => {
    await signIn("alice");
    mocks.save.mockRejectedValue(new Error("Offline"));
    await act(async () => {
      expect(await store.addApp(application)).toBe(false);
    });
    expect(store.apps).toEqual([]);
    expect(store.toasts.some((toast) => toast.message.includes("Not saved: Offline"))).toBe(true);
  });

  it("serializes rapid edits against the latest saved record", async () => {
    mocks.load.mockResolvedValue({ ...empty("alice"), apps: [{ ...application, id: "one" }] });
    await signIn("alice");
    await act(async () => {
      await Promise.all([
        store.updateApp("one", { company: "New company" }),
        store.setStatus("one", "interview"),
      ]);
    });
    expect(store.apps[0]).toMatchObject({
      company: "New company",
      status: "interview",
      progress: 60,
    });
  });

  it("resets later stages when moving from Interviewing back to Applied", async () => {
    mocks.load.mockResolvedValue({
      ...empty("alice"),
      apps: [
        {
          ...application,
          id: "one",
          status: "interview",
          progress: 60,
          timeline: {
            saved: "2026-12-01",
            applied: "2026-12-02",
            interview: "2026-12-03",
            codeAssessment: "2026-12-02",
          },
        },
      ],
    });
    await signIn("alice");
    await act(async () => {
      await store.setStatus("one", "applied");
    });
    expect(store.apps[0]).toMatchObject({
      status: "applied",
      progress: 30,
      timeline: { saved: "2026-12-01", applied: "2026-12-02" },
    });
    expect(store.apps[0].timeline.interview).toBeUndefined();
    expect(store.apps[0].timeline.codeAssessment).toBeUndefined();
    expect(mocks.save.mock.calls[0][1].timeline.interview).toBeUndefined();
  });

  it("applies the same rollback when editing an application", async () => {
    mocks.load.mockResolvedValue({
      ...empty("alice"),
      apps: [
        {
          ...application,
          id: "one",
          status: "offer",
          timeline: {
            applied: "2026-12-01",
            interview: "2026-12-02",
            offer: "2026-12-03",
            emailConfirmation: "2026-12-01",
          },
        },
      ],
    });
    await signIn("alice");
    await act(async () => {
      await store.updateApp("one", { status: "applied", progress: 30 });
    });
    expect(store.apps[0].timeline).toEqual({ applied: "2026-12-01" });
  });

  it("restores the next stage only when it is explicitly selected again", async () => {
    mocks.load.mockResolvedValue({
      ...empty("alice"),
      apps: [
        {
          ...application,
          id: "one",
          status: "interview",
          timeline: { applied: "2026-12-01", interview: "2026-12-02" },
        },
      ],
    });
    await signIn("alice");
    await act(async () => {
      await store.setStatus("one", "applied");
      await store.setStatus("one", "interview");
    });
    expect(store.apps[0].status).toBe("interview");
    expect(store.apps[0].timeline.interview).toBeTruthy();
    expect(store.apps[0].timeline.interview).not.toBe("2026-12-02");
  });

  it("saves confirmation and assessment as real statuses with suggested progress", async () => {
    mocks.load.mockResolvedValue({
      ...empty("alice"),
      apps: [{ ...application, id: "one", timeline: { applied: "2026-12-01" } }],
    });
    await signIn("alice");
    await act(async () => {
      await store.setStatus("one", "emailConfirmation");
    });
    expect(store.apps[0]).toMatchObject({ status: "emailConfirmation", progress: 40 });
    expect(store.apps[0].timeline.emailConfirmation).toBeTruthy();
    await act(async () => {
      await store.setStatus("one", "codeAssessment");
    });
    expect(store.apps[0]).toMatchObject({ status: "codeAssessment", progress: 50 });
    expect(store.apps[0].timeline.emailConfirmation).toBeTruthy();
    expect(store.apps[0].timeline.codeAssessment).toBeTruthy();
  });

  it("allows skipping confirmation and assessment when moving directly to Interviewing", async () => {
    mocks.load.mockResolvedValue({
      ...empty("alice"),
      apps: [{ ...application, id: "one", timeline: { applied: "2026-12-01" } }],
    });
    await signIn("alice");
    await act(async () => {
      await store.setStatus("one", "interview");
    });
    expect(store.apps[0].timeline.emailConfirmation).toBeUndefined();
    expect(store.apps[0].timeline.codeAssessment).toBeUndefined();
    expect(store.apps[0].status).toBe("interview");
  });

  it("keeps the existing assessment status and date when saving fails", async () => {
    mocks.load.mockResolvedValue({
      ...empty("alice"),
      apps: [
        {
          ...application,
          id: "one",
          status: "codeAssessment",
          timeline: { codeAssessment: "2026-12-03" },
        },
      ],
    });
    await signIn("alice");
    mocks.save.mockRejectedValueOnce(new Error("Offline"));
    await act(async () => {
      expect(await store.setStatus("one", "applied")).toBe(false);
    });
    expect(store.apps[0].status).toBe("codeAssessment");
    expect(store.apps[0].timeline.codeAssessment).toBe("2026-12-03");
  });

  it("keeps a failed workspace load blocked until retry succeeds", async () => {
    mocks.load.mockRejectedValueOnce(new Error("Network error"));
    act(() => mocks.listener?.("SIGNED_IN", session("alice")));
    await waitFor(() => expect(store.loadError).toBeTruthy());
    expect(store.apps).toEqual([]);
    act(() => store.retryLoad());
    await waitFor(() => expect(store.loading).toBe(false));
    expect(store.loadError).toBeNull();
  });

  it("does not expose an old account's late response after account switching", async () => {
    let resolve!: (workspace: Workspace) => void;
    mocks.load.mockImplementationOnce(
      () =>
        new Promise<Workspace>((done) => {
          resolve = done;
        }),
    );
    act(() => mocks.listener?.("SIGNED_IN", session("alice")));
    await waitFor(() => expect(mocks.load).toHaveBeenCalledWith("alice"));
    await signIn("bob");
    await act(async () =>
      resolve({ ...empty("alice"), apps: [{ ...application, id: "private-alice" }] }),
    );
    expect(store.user?.email).toBe("bob@example.com");
    expect(store.apps).toEqual([]);
  });

  it("clears private data and surfaces on logout, including an in-flight write", async () => {
    await signIn("alice");
    act(() => store.openForm(null));
    let resolve!: (app: Application) => void;
    mocks.save.mockImplementation(
      (_table: string, item: Application) =>
        new Promise<Application>((done) => {
          resolve = () => done(item);
        }),
    );
    let result!: Promise<boolean>;
    act(() => {
      result = store.addApp(application);
    });
    await waitFor(() => expect(mocks.save).toHaveBeenCalled());
    await act(async () => {
      await store.logout();
      resolve({ ...application, id: "unused" });
      expect(await result).toBe(false);
    });
    expect(store.user).toBeNull();
    expect(store.apps).toEqual([]);
    expect(store.form.open).toBe(false);
  });
});
