import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Application } from "./data";
import {
  clearImageCache,
  createApplicationFromNote,
  displayImages,
  loadWorkspace,
  saveRecord,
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
  for (const name of ["select", "eq", "order", "range", "update", "insert"])
    builder[name] = vi.fn(() => builder);
  builder.single = vi.fn(async () => result);
  builder.then = (resolve: (value: object) => unknown) => Promise.resolve(result).then(resolve);
  return builder;
}
beforeEach(() => {
  vi.clearAllMocks();
  clearImageCache();
});

describe("Supabase repository", () => {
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
