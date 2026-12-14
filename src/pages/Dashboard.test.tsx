// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED, type Application } from "../lib/data";
import { SEED_NOTES, type Note } from "../lib/notes";
import Dashboard from "./Dashboard";

const mocks = vi.hoisted(() => ({ store: vi.fn(), openForm: vi.fn(), openNoteForm: vi.fn() }));
vi.mock("../lib/store", () => ({
  useStore: () => mocks.store(),
  originFrom: () => ({ x: 10, y: 20 }),
}));
vi.mock("../components/charts", () => ({
  CountUp: ({ value, suffix = "" }: { value: number; suffix?: string }) => (
    <span>
      {value}
      {suffix}
    </span>
  ),
  Heatmap: () => <div data-testid="chart" />,
  PlatformBars: () => <div data-testid="chart" />,
  RingGauge: () => <div data-testid="chart" />,
  SemiGauge: ({ value }: { value: number }) => (
    <div data-testid="chart" aria-label={`${value} monthly submissions`} />
  ),
}));
vi.mock("../components/AppRow", () => ({
  default: ({ app }: { app: Application }) => <li>{app.company}</li>,
}));

function workspace(apps: Application[] = [], notes: Note[] = []) {
  mocks.store.mockReturnValue({
    apps,
    notes,
    user: { name: "Student" },
    goal: 20,
    dismissed: [],
    openForm: mocks.openForm,
    openNoteForm: mocks.openNoteForm,
    navigate: vi.fn(),
    openDetail: vi.fn(),
    openNoteDetail: vi.fn(),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  workspace();
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("dashboard empty state", () => {
  it("offers both creation actions without empty statistics or success claims", () => {
    render(<Dashboard />);
    expect(screen.getByRole("region", { name: "Your next chapter starts here." })).toBeTruthy();
    expect(screen.queryAllByTestId("chart")).toHaveLength(0);
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.queryByText("All caught up")).toBeNull();
    expect(screen.queryByText("Recent applications")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add application" }));
    expect(mocks.openForm).toHaveBeenCalledExactlyOnceWith(null, { x: 10, y: 20 });
    fireEvent.click(screen.getByRole("button", { name: "Save a note" }));
    expect(mocks.openNoteForm).toHaveBeenCalledExactlyOnceWith(null, { x: 10, y: 20 });
  });

  it("keeps existing notes accessible while there are no applications", () => {
    workspace([], [{ ...SEED_NOTES[0], status: "toapply", deadline: undefined }]);
    render(<Dashboard />);
    expect(screen.getByRole("heading", { name: "To apply" })).toBeTruthy();
    expect(screen.getByText("saved notes waiting").parentElement?.textContent).toContain("1");
    expect(screen.getByRole("button", { name: "View notes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save a note" })).toBeTruthy();
    expect(screen.queryAllByTestId("chart")).toHaveLength(0);
  });

  it("restores analytics after adding an application and the empty state after deleting the last one", () => {
    const view = render(<Dashboard />);
    workspace([{ ...SEED[0], status: "applied", timeline: {} }]);
    view.rerender(<Dashboard />);
    expect(screen.queryByRole("heading", { name: "Your next chapter starts here." })).toBeNull();
    expect(screen.getByRole("heading", { name: "Recent applications" })).toBeTruthy();
    expect(screen.getAllByTestId("chart")).toHaveLength(4);
    expect(screen.queryByText("+8%")).toBeNull();
    workspace();
    view.rerender(<Dashboard />);
    expect(screen.getByRole("button", { name: "Add application" })).toBeTruthy();
    expect(screen.queryAllByTestId("chart")).toHaveLength(0);
  });

  it("does not claim measured rates when all roles are only saved", () => {
    workspace([{ ...SEED[0], status: "saved", timeline: {} }]);
    render(<Dashboard />);
    expect(screen.getByLabelText("No response rate yet")).toBeTruthy();
    expect(screen.getByLabelText("No interview rate yet")).toBeTruthy();
    expect(screen.getByText("Response rate appears once you apply.")).toBeTruthy();
    expect(screen.queryByText("+8%")).toBeNull();
  });
});

describe("dashboard monthly goal", () => {
  function monthlyTotal() {
    return screen.getByText("of 20 submitted this month").previousElementSibling?.textContent;
  }

  it("uses only this month's submitted dates for the number, gauge, percentage and remaining count", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 10, 12));
    workspace([
      { ...SEED[0], dateApplied: "2026-12-01", status: "applied" },
      { ...SEED[1], dateApplied: "2026-12-10", status: "offer" },
      { ...SEED[2], dateApplied: "2026-12-10", status: "saved" },
      { ...SEED[3], dateApplied: "2026-11-30", status: "applied" },
      { ...SEED[4], dateApplied: "2027-01-01", status: "applied" },
    ]);
    render(<Dashboard />);
    expect(monthlyTotal()).toBe("2");
    expect(screen.getByLabelText("2 monthly submissions")).toBeTruthy();
    expect(screen.getByText("10%")).toBeTruthy();
    expect(screen.getByText("18 to go")).toBeTruthy();
    expect(screen.getByText("Total applied").nextElementSibling?.textContent).toBe("4");
  });

  it("recalculates after a local month rollover even when the applications have not changed", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
    workspace([
      { ...SEED[0], dateApplied: "2026-12-01", status: "applied" },
      { ...SEED[1], dateApplied: "2026-12-31", status: "applied" },
      { ...SEED[2], dateApplied: "2027-01-01", status: "applied" },
    ]);
    const view = render(<Dashboard />);
    expect(monthlyTotal()).toBe("2");
    vi.setSystemTime(new Date(2027, 0, 1, 0, 0, 0));
    view.rerender(<Dashboard />);
    expect(monthlyTotal()).toBe("1");
    expect(screen.getByLabelText("1 monthly submissions")).toBeTruthy();
    expect(screen.getByText("19 to go")).toBeTruthy();
  });

  it("keeps goal progress at zero when every record is saved or outside the month", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 10, 12));
    workspace([
      { ...SEED[0], dateApplied: "2026-12-01", status: "saved" },
      { ...SEED[1], dateApplied: "2026-11-30", status: "applied" },
    ]);
    render(<Dashboard />);
    expect(monthlyTotal()).toBe("0");
    expect(screen.getByLabelText("0 monthly submissions")).toBeTruthy();
    expect(screen.getByText("20 to go")).toBeTruthy();
  });
});

describe("dashboard follow-up reminders", () => {
  it("announces dismissal only after it succeeds and then shows the next due record", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 15, 12));
    workspace([
      { ...SEED[0], id: "first", company: "First due", status: "applied", dateApplied: "2026-12-01", followUp: "2026-12-10" },
      { ...SEED[1], id: "second", company: "Second due", status: "applied", dateApplied: "2026-12-02", followUp: "2026-12-11" },
    ]);
    const store = mocks.store();
    store.dismissFollowUp = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    store.toast = vi.fn();
    const view = render(<Dashboard />);
    const dismiss = screen.getByRole("button", { name: "Dismiss follow-up for First due" });
    await act(async () => { fireEvent.click(dismiss); });
    expect(store.toast).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(dismiss); });
    expect(store.dismissFollowUp).toHaveBeenNthCalledWith(2, "first");
    expect(store.toast).toHaveBeenCalledExactlyOnceWith("Dismissed First due", "neutral");
    store.dismissed = ["first"];
    view.rerender(<Dashboard />);
    expect(await screen.findByRole("button", { name: "Dismiss follow-up for Second due" })).toBeTruthy();
  });
  it("waits until the scheduled local calendar date, including when the page rerenders with unchanged records", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 23, 59, 59));
    workspace([
      { ...SEED[0], status: "applied", dateApplied: "2026-11-01", followUp: "2026-12-10" },
    ]);
    const view = render(<Dashboard />);
    expect(screen.queryByRole("heading", { name: "Follow up needed" })).toBeNull();
    expect(screen.getByRole("heading", { name: "All caught up" })).toBeTruthy();

    vi.setSystemTime(new Date(2026, 11, 10, 0, 0, 0));
    view.rerender(<Dashboard />);
    expect(screen.getByRole("heading", { name: "Follow up needed" })).toBeTruthy();
    expect(screen.getByText("Follow-up scheduled for Dec 10")).toBeTruthy();
    expect(screen.getByText("Follow-up due Dec 10")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(mocks.store().openDetail).toHaveBeenCalledWith(SEED[0].id, { x: 10, y: 20 });
  });

  it("explains the seven-day fallback when no follow-up date was set", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 10, 12));
    workspace([{ ...SEED[0], status: "applied", dateApplied: "2026-12-03", followUp: undefined }]);
    render(<Dashboard />);
    expect(screen.getByRole("heading", { name: "Follow up needed" })).toBeTruthy();
    expect(screen.getByText("No reply after seven days")).toBeTruthy();
    expect(screen.getByText("Follow-up due Dec 10")).toBeTruthy();
    expect(screen.queryByText(/Follow-up scheduled for/)).toBeNull();
  });
});

describe("dashboard record selection", () => {
  it("limits recent applications to the five newest dates without sorting the source array", () => {
    const apps = Array.from({ length: 6 }, (_, index) => ({ ...SEED[0], id: String(index),
      company: `Company ${index}`, dateApplied: `2026-12-0${index + 1}`, status: "saved" as const }));
    workspace(apps);
    render(<Dashboard />);
    const recent = screen.getByRole("heading", { name: "Recent applications" }).closest("section")!;
    expect(within(recent).getAllByRole("listitem").map((node) => node.textContent))
      .toEqual(["Company 5", "Company 4", "Company 3", "Company 2", "Company 1"]);
    expect(apps[0].company).toBe("Company 0");
  });

  it("shows only the next three valid unapplied deadlines in date order", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 15, 12));
    const dates = ["2026-12-20", "2026-12-15", "2026-12-17", "2026-12-16", "2026-12-14", "2026-02-30"];
    workspace([], dates.map((deadline, index) => ({ ...SEED_NOTES[0], id: String(index),
      title: `Deadline ${index}`, deadline, status: "toapply" })));
    render(<Dashboard />);
    const upcoming = screen.getByRole("heading", { name: "To apply" }).closest("section")!;
    const items = within(upcoming).getAllByRole("listitem");
    expect(items.map((item) => item.textContent?.match(/Deadline \d/)?.[0]))
      .toEqual(["Deadline 1", "Deadline 3", "Deadline 2"]);
    fireEvent.click(within(items[0]).getByRole("button"));
    expect(mocks.store().openNoteDetail).toHaveBeenCalledWith("1", { x: 10, y: 20 });
  });
});
