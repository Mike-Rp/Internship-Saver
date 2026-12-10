// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  SemiGauge: () => <div data-testid="chart" />,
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
afterEach(cleanup);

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
