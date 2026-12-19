import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Application } from "./data";
import { SEED_NOTES } from "./notes";
import {
  clearImageCache,
  createApplicationFromNote,
  displayImages,
  deleteRecord,
  loadWorkspace,
  saveRecord,
  saveProfile,
  refreshImageLinks,
} from "./workspace";

const mocks = vi.hoisted(() => ({ from: vi.fn(), upload: vi.fn(), signed: vi.fn(), rpc: vi.fn() }));
vi.mock("./supabase", () => ({
  database: () => ({
    from: mocks.from,
    rpc: mocks.rpc,
    storage: { from: () => ({ upload: mocks.upload, createSignedUrl: mocks.signed }) },
  }),
}));
const item: Application = {
  id: "one",
  company: "Company",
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
function query(result: object) {
  const builder: Record<string, unknown> = {};
  for (const name of ["select", "eq", "order", "range", "update", "insert", "delete"])
    builder[name] = vi.fn(() => builder);
  builder.single = vi.fn(async () => result);
  builder.then = (resolve: (value: object) => unknown) => Promise.resolve(result).then(resolve);
  return builder;
}
beforeEach(() => {
  vi.clearAllMocks();
  clearImageCache();
});
afterEach(() => vi.unstubAllGlobals());

describe("Supabase repository", () => {
  it.each([true, false])("persists the chosen application type in JSON on save (insert=%s)", async (insert) => {
    const builder = query({ data: { id: "one" }, error: null });
    mocks.from.mockReturnValue(builder);
    const saved = await saveRecord("applications", { ...item, applicationType: "job" }, "alice", insert);
    expect(insert ? builder.insert : builder.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ applicationType: "job" }) }),
    );
    expect(saved.applicationType).toBe("job");
  });

  it("loads saved application types while leaving older JSON records unclassified", async () => {
    mocks.from.mockImplementation((table: string) => table === "profiles"
      ? query({ data: { id: "alice" }, error: null })
      : query({ data: table === "notes" ? [] : [
        { id: "job", data: { ...item, applicationType: "job" } },
        { id: "internship", data: { ...item, applicationType: "internship" } },
        { id: "legacy", data: item },
      ], error: null }));
    expect((await loadWorkspace("alice")).apps.map((app) => app.applicationType))
      .toEqual(["job", "internship", undefined]);
  });
  it("requests an empty final page for an exact page boundary using stable owner-scoped ordering", async () => {
    const builders: ReturnType<typeof query>[] = [];
    const page = Array.from({ length: 500 }, (_, index) => ({ id: String(index), data: item }));
    mocks.from.mockImplementation((table: string) => {
      if (table === "profiles") return query({ data: { id: "alice" }, error: null });
      if (table === "notes") return query({ data: [], error: null });
      const builder = query({ data: builders.length ? [] : page, error: null });
      builders.push(builder);
      return builder;
    });
    expect((await loadWorkspace("alice")).apps).toHaveLength(500);
    expect(builders).toHaveLength(2);
    expect(builders[0].range).toHaveBeenCalledExactlyOnceWith(0, 499);
    expect(builders[1].range).toHaveBeenCalledExactlyOnceWith(500, 999);
    for (const builder of builders) {
      expect(builder.eq).toHaveBeenCalledWith("user_id", "alice");
      expect(builder.order).toHaveBeenNthCalledWith(1, "created_at", { ascending: false });
      expect(builder.order).toHaveBeenNthCalledWith(2, "id");
    }
  });

  it("rejects a failed later page instead of presenting a truncated workspace", async () => {
    const error = new Error("second page failed");
    let page = 0;
    mocks.from.mockImplementation((table: string) => {
      if (table === "profiles") return query({ data: { id: "alice" }, error: null });
      if (table === "notes") return query({ data: [], error: null });
      return query(page++ === 0
        ? { data: Array.from({ length: 500 }, (_, id) => ({ id: String(id), data: item })), error: null }
        : { data: null, error });
    });
    await expect(loadWorkspace("alice")).rejects.toBe(error);
  });

  it.each([undefined, "", 12])("rejects records with unusable identifiers: %s", async (id) => {
    mocks.from.mockImplementation((table: string) => table === "profiles"
      ? query({ data: { id: "alice" }, error: null })
      : query({ data: [{ id, data: item }], error: null }));
    await expect(loadWorkspace("alice")).rejects.toThrow("no identifier");
  });
  it("renews private links across applications and notes without mutating workspace data", async () => {
    mocks.signed.mockResolvedValueOnce({ data: { signedUrl: "https://signed.example/old-app" }, error: null })
      .mockResolvedValueOnce({ data: { signedUrl: "https://signed.example/old-note" }, error: null });
    const [appImage, noteImage] = await displayImages(["storage:alice/app-image", "storage:alice/note-image"], "alice");
    const workspace = { ownerId: "alice", profile: { id: "alice", name: "Alice", goal: 20, dismissed: [] },
      apps: [{ ...item, images: [appImage] }],
      notes: [{ ...SEED_NOTES[0], images: [noteImage] }] };
    mocks.signed.mockImplementation(async (path: string) => ({
      data: { signedUrl: `https://signed.example/new/${path}` }, error: null,
    }));
    const renewed = await refreshImageLinks(workspace);
    expect(renewed.apps[0].images).toEqual(["https://signed.example/new/alice/app-image"]);
    expect(renewed.notes[0].images).toEqual(["https://signed.example/new/alice/note-image"]);
    expect(renewed.apps[0].company).toBe(item.company);
    expect(renewed.profile).toBe(workspace.profile);
    expect(workspace.apps[0].images).toEqual([appImage]);
    expect(workspace.notes[0].images).toEqual([noteImage]);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("rejects failed link renewal without changing the current image references", async () => {
    mocks.signed.mockResolvedValueOnce({ data: { signedUrl: "https://signed.example/current" }, error: null });
    const images = await displayImages(["storage:alice/image"], "alice");
    const workspace = { ownerId: "alice", profile: { id: "alice", name: "Alice", goal: 20, dismissed: [] },
      apps: [{ ...item, images }], notes: [] };
    const error = new Error("signing unavailable");
    mocks.signed.mockResolvedValue({ data: null, error });
    await expect(refreshImageLinks(workspace)).rejects.toBe(error);
    expect(workspace.apps[0].images).toEqual(["https://signed.example/current"]);
  });
  it.each([
    ["empty", () => new Response(new Blob([], { type: "image/png" })), "empty"],
    ["unsupported", () => new Response(new Blob(["document"], { type: "application/pdf" })), "PNG"],
    ["failed response", () => new Response(new Blob(["image"], { type: "image/png" }), { status: 500 }), "PNG"],
    ["oversized", () => new Response(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" })), "5 MB"],
  ] as const)("rejects %s blob data at the persistence boundary before uploading", async (_name, response, message) => {
    vi.stubGlobal("fetch", vi.fn(async () => response()));
    await expect(saveRecord("applications", { ...item, images: ["blob:invalid"] }, "alice", true))
      .rejects.toThrow(message);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.signed).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("rejects uploads completed after cache cleanup and permits a fresh attempt", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Blob(["image"], { type: "image/png" }))));
    let finish!: (value: { error: null }) => void;
    mocks.upload.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
      .mockResolvedValue({ error: null });
    mocks.signed.mockResolvedValue({ data: { signedUrl: "https://signed.example/fresh" }, error: null });
    mocks.from.mockReturnValue(query({ data: { id: "one" }, error: null }));
    const record = { ...item, images: ["blob:pending"] };
    const request = saveRecord("applications", record, "alice", true);
    await vi.waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(1));
    clearImageCache();
    finish({ error: null });
    await expect(request).rejects.toThrow("upload expired");
    expect(mocks.from).not.toHaveBeenCalled();
    await expect(saveRecord("applications", record, "alice", true)).resolves.toMatchObject({ id: "one" });
    expect(mocks.upload).toHaveBeenCalledTimes(2);
  });
  it.each(["applications", "notes"] as const)(
    "scopes %s deletion to both record and owner without touching shared files",
    async (table) => {
      const builder = query({ data: { id: "record" }, error: null });
      mocks.from.mockReturnValue(builder);
      await deleteRecord(table, "record", "alice");
      expect(mocks.from).toHaveBeenCalledExactlyOnceWith(table);
      expect(builder.delete).toHaveBeenCalledTimes(1);
      expect(builder.eq).toHaveBeenCalledWith("id", "record");
      expect(builder.eq).toHaveBeenCalledWith("user_id", "alice");
      expect(mocks.upload).not.toHaveBeenCalled();
      expect(mocks.signed).not.toHaveBeenCalled();
    },
  );

  it("propagates deletion errors to prevent premature success announcements", async () => {
    const error = new Error("delete denied");
    mocks.from.mockReturnValue(query({ data: null, error }));
    await expect(deleteRecord("notes", "record", "alice")).rejects.toBe(error);
  });

  it("scopes profile patches and returns normalized server settings", async () => {
    const builder = query({ data: { id: "alice", name: " Alice ", goal: 21.5 }, error: null });
    mocks.from.mockReturnValue(builder);
    await expect(saveProfile("alice", { name: "Alice" })).resolves.toEqual({
      id: "alice", name: "Alice", goal: 22, dismissed: [],
    });
    expect(builder.update).toHaveBeenCalledExactlyOnceWith({ name: "Alice" });
    expect(builder.eq).toHaveBeenCalledExactlyOnceWith("id", "alice");
  });

  it.each([null, { id: "bob" }])("rejects unconfirmed profile writes: %j", async (data) => {
    mocks.from.mockReturnValue(query({ data, error: null }));
    await expect(saveProfile("alice", { goal: 30 })).rejects.toThrow("profile");
  });

  it("preserves database errors from profile writes and atomic conversion", async () => {
    const error = new Error("policy denied");
    mocks.from.mockReturnValue(query({ data: null, error }));
    await expect(saveProfile("alice", { goal: 30 })).rejects.toBe(error);
    mocks.rpc.mockResolvedValue({ data: null, error });
    mocks.from.mockClear();
    await expect(createApplicationFromNote(item, "note", "alice")).rejects.toBe(error);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not report success for a missing write confirmation", async () => {
    mocks.from.mockReturnValue(query({ data: null, error: null }));
    await expect(saveRecord("applications", item, "alice", true)).rejects.toThrow("confirmed");
  });
  it("rejects missing data instead of presenting an empty workspace", async () => {
    mocks.from.mockImplementation((table: string) =>
      table === "profiles"
        ? query({ data: { id: "alice" }, error: null })
        : query({ data: null, error: null }),
    );
    await expect(loadWorkspace("alice")).rejects.toThrow("records were unavailable");
  });
  it("rejects a profile response for a different owner", async () => {
    mocks.from.mockImplementation((table: string) =>
      table === "profiles"
        ? query({ data: { id: "bob" }, error: null })
        : query({ data: [], error: null }),
    );
    await expect(loadWorkspace("alice")).rejects.toThrow("profile was unavailable");
  });
  it("uploads concurrent references to the same blob once", async () => {
    const fetchImage = vi.fn(async () => new Response(new Blob(["image"], { type: "image/png" })));
    vi.stubGlobal("fetch", fetchImage);
    mocks.upload.mockResolvedValue({ error: null });
    mocks.signed.mockResolvedValue({
      data: { signedUrl: "https://signed.example/image" },
      error: null,
    });
    mocks.from.mockReturnValue(query({ data: { id: "one" }, error: null }));
    await saveRecord(
      "applications",
      { ...item, images: ["blob:same", "blob:same"] },
      "alice",
      true,
    );
    expect(fetchImage).toHaveBeenCalledTimes(1);
    expect(mocks.upload).toHaveBeenCalledTimes(1);
  });
  it("allows retry after a shared upload fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Blob(["image"], { type: "image/png" }))),
    );
    mocks.upload
      .mockResolvedValueOnce({ error: new Error("offline") })
      .mockResolvedValue({ error: null });
    mocks.signed.mockResolvedValue({
      data: { signedUrl: "https://signed.example/image" },
      error: null,
    });
    mocks.from.mockReturnValue(query({ data: { id: "one" }, error: null }));
    const record = { ...item, images: ["blob:retry"] };
    await expect(saveRecord("applications", record, "alice", true)).rejects.toThrow("offline");
    await expect(saveRecord("applications", record, "alice", true)).resolves.toMatchObject({
      id: "one",
    });
    expect(mocks.upload).toHaveBeenCalledTimes(2);
  });
  it("does not repopulate the image cache from a request made before account cleanup", async () => {
    let finish!: (value: unknown) => void;
    mocks.signed.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const request = displayImages(["storage:alice/image"], "alice");
    clearImageCache();
    finish({ data: { signedUrl: "https://signed.example/stale" }, error: null });
    await expect(request).rejects.toThrow("expired");
    await expect(
      saveRecord(
        "applications",
        { ...item, images: ["https://signed.example/stale"] },
        "alice",
        true,
      ),
    ).rejects.toThrow("reattach");
  });
  it.each([null, {}, { signedUrl: "" }, { signedUrl: "javascript:alert(1)" }])(
    "rejects invalid signed-link response %j",
    async (data) => {
      mocks.signed.mockResolvedValue({ data, error: null });
      await expect(displayImages(["storage:alice/image"], "alice")).rejects.toThrow(
        "private image link",
      );
    },
  );
  it.each(["alice/../bob/image", "alice/%2e%2e", "alice/", "alice//image", "bob/image"])(
    "rejects malformed or foreign storage path %s",
    async (path) => {
      await expect(displayImages([`storage:${path}`], "alice")).rejects.toThrow("attachment");
      expect(mocks.signed).not.toHaveBeenCalled();
    },
  );
  it("enforces attachment limits before uploads and atomic note conversion", async () => {
    const over = { ...item, images: Array(9).fill("blob:image") };
    await expect(saveRecord("applications", over, "alice", true)).rejects.toThrow("8 attachments");
    await expect(createApplicationFromNote(over, "note", "alice")).rejects.toThrow("8 attachments");
    await expect(
      saveRecord(
        "notes",
        { ...SEED_NOTES[0], images: Array(13).fill("blob:image") },
        "alice",
        true,
      ),
    ).rejects.toThrow("12 attachments");
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("does not block editing existing legacy attachments solely for being over the limit", async () => {
    mocks.signed.mockResolvedValue({
      data: { signedUrl: "https://signed.example/image" },
      error: null,
    });
    mocks.from.mockReturnValue(query({ data: { id: "one" }, error: null }));
    await expect(
      saveRecord(
        "applications",
        { ...item, images: Array(9).fill("storage:alice/image") },
        "alice",
      ),
    ).resolves.toMatchObject({ id: "one" });
  });
  it.each([true, false])(
    "trims application fields on save (insert=%s) without changing multiline content or the draft",
    async (insert) => {
      const builder = query({ data: { id: "one" }, error: null });
      mocks.from.mockReturnValue(builder);
      const original = {
        ...item,
        company: "  Example  Company  ",
        role: " Intern \t",
        location: "  Metro Manila  ",
        contactEmail: "  hr@example.com ",
        link: " https://example.com/jobs?q=web%20intern#apply ",
        notes: " \nIntroduction\r\n\r\n  Keep this indentation  and spacing.\r\nLast line\n ",
        rejectionReason: " \nFeedback\n\n  More detail\n ",
        followUp: " 2026-12-16 ",
      };
      const saved = await saveRecord("applications", original, "alice", insert);
      const expected = {
        company: "Example  Company",
        role: "Intern",
        location: "Metro Manila",
        contactEmail: "hr@example.com",
        link: "https://example.com/jobs?q=web%20intern#apply",
        notes: "Introduction\r\n\r\n  Keep this indentation  and spacing.\r\nLast line",
        rejectionReason: "Feedback\n\n  More detail",
        followUp: "2026-12-16",
      };
      expect(insert ? builder.insert : builder.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining(expected) }),
      );
      expect(saved).toMatchObject(expected);
      expect(saved.id).toBe(original.id);
      expect(saved.timeline).toBe(original.timeline);
      expect(original.company).toBe("  Example  Company  ");
      expect(original.notes.endsWith("\n ")).toBe(true);
    },
  );

  it.each([true, false])(
    "trims note fields and link labels on save (insert=%s), with blank optional fields unset",
    async (insert) => {
      const builder = query({ data: { id: "one" }, error: null });
      mocks.from.mockReturnValue(builder);
      const original = {
        ...SEED_NOTES[0],
        images: [],
        title: "  An opportunity \n",
        company: " \t ",
        position: " Intern  role ",
        body: "\nFirst line\n\n  Indented line  with spaces\nLast line\n",
        deadline: "  ",
        links: [
          {
            id: "link-id",
            url: "  https://example.com/?q=web%20intern#apply  ",
            label: "  Job  post  ",
          },
          { id: "blank", url: "mailto:hr@example.com", label: " \t " },
        ],
      };
      const saved = await saveRecord("notes", original, "alice", insert);
      const expected = {
        title: "An opportunity",
        company: undefined,
        position: "Intern  role",
        deadline: undefined,
        body: "First line\n\n  Indented line  with spaces\nLast line",
        links: [
          { id: "link-id", url: "https://example.com/?q=web%20intern#apply", label: "Job  post" },
          { id: "blank", url: "mailto:hr@example.com", label: undefined },
        ],
      };
      expect(insert ? builder.insert : builder.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining(expected) }),
      );
      expect(saved).toMatchObject(expected);
      expect(saved.createdAt).toBe(original.createdAt);
      expect(original.links[0].label).toBe("  Job  post  ");
      expect(original.company).toBe(" \t ");
    },
  );

  it("trims the atomic note-to-application payload too", async () => {
    mocks.rpc.mockResolvedValue({ data: "one", error: null });
    const saved = await createApplicationFromNote(
      { ...item, company: " Company ", notes: " \nFirst\n\n  Next\n " },
      "note",
      "alice",
    );
    expect(mocks.rpc).toHaveBeenCalledWith(
      "create_application_from_note",
      expect.objectContaining({
        p_data: expect.objectContaining({ company: "Company", notes: "First\n\n  Next" }),
      }),
    );
    expect(saved.company).toBe("Company");
  });

  it("rejects attachment paths belonging to a different user", async () => {
    await expect(displayImages(["storage:bob/private-file"], "alice")).rejects.toThrow(
      "another account",
    );
    expect(mocks.signed).not.toHaveBeenCalled();
  });

  it("stores durable paths instead of expiring signed URLs", async () => {
    mocks.signed.mockResolvedValue({
      data: { signedUrl: "https://signed.example/private" },
      error: null,
    });
    const [image] = await displayImages(["storage:alice/image"], "alice");
    const builder = query({ data: { id: "one" }, error: null });
    mocks.from.mockReturnValue(builder);
    await saveRecord("applications", { ...item, images: [image] }, "alice", true);
    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "alice",
        data: expect.objectContaining({ images: ["storage:alice/image"] }),
      }),
    );
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.signed).toHaveBeenCalledTimes(2);
  });

  it("does not write an unrecognized image URL to the database", async () => {
    await expect(
      saveRecord(
        "applications",
        { ...item, images: ["https://unknown.example/image"] },
        "alice",
        true,
      ),
    ).rejects.toThrow("reattach");
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("propagates a database write error instead of returning success", async () => {
    mocks.from.mockReturnValue(query({ data: null, error: new Error("write failed") }));
    await expect(saveRecord("applications", item, "alice", true)).rejects.toThrow("write failed");
  });

  it("does not commit an insert when attachment signing fails", async () => {
    mocks.signed.mockResolvedValueOnce({
      data: { signedUrl: "https://signed.example/private" },
      error: null,
    });
    const [image] = await displayImages(["storage:alice/image"], "alice");
    mocks.signed.mockResolvedValueOnce({ data: null, error: new Error("Signing failed") });
    await expect(
      saveRecord("applications", { ...item, images: [image] }, "alice", true),
    ).rejects.toThrow("Signing failed");
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("uses a database transaction function to move notes atomically", async () => {
    mocks.rpc.mockResolvedValue({ data: "one", error: null });
    expect(await createApplicationFromNote(item, "note", "alice")).toEqual(item);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "create_application_from_note",
      expect.objectContaining({ p_id: "one", p_note_id: "note" }),
    );
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("loads more than one page without losing records", async () => {
    const firstPage = Array.from({ length: 500 }, (_, i) => ({ id: String(i), data: item }));
    let page = 0;
    mocks.from.mockImplementation((table: string) => {
      if (table === "profiles")
        return query({
          data: { id: "alice", name: "Alice", goal: 20, dismissed: [] },
          error: null,
        });
      if (table === "notes") return query({ data: [], error: null });
      return query({ data: page++ === 0 ? firstPage : [{ id: "last", data: item }], error: null });
    });
    const workspace = await loadWorkspace("alice");
    expect(workspace.apps).toHaveLength(501);
    expect(workspace.apps.at(-1)?.id).toBe("last");
  });

  it("preserves dated legacy milestones by loading their latest recorded stage", async () => {
    mocks.from.mockImplementation((table: string) => {
      if (table === "profiles")
        return query({
          data: { id: "alice", name: "Alice", goal: 20, dismissed: [] },
          error: null,
        });
      if (table === "notes") return query({ data: [], error: null });
      return query({
        data: [
          {
            id: "one",
            data: {
              ...item,
              status: "applied",
              progress: 30,
              timeline: {
                applied: "2026-12-01",
                emailConfirmation: "2026-12-02",
                codeAssessment: "2026-12-03",
              },
            },
          },
        ],
        error: null,
      });
    });
    const workspace = await loadWorkspace("alice");
    expect(workspace.apps[0]).toMatchObject({ status: "codeAssessment", progress: 50 });
    expect(workspace.apps[0].timeline).toEqual({
      applied: "2026-12-01",
      emailConfirmation: "2026-12-02",
      codeAssessment: "2026-12-03",
    });
  });
});
