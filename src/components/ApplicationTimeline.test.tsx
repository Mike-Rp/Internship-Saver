// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Application } from "../lib/data";
import ApplicationTimeline from "./ApplicationTimeline";

afterEach(cleanup);
const app: Application = {
  id: "one",
  company: "Company",
  role: "Intern",
  setup: "remote",
  location: "",
  platform: "other",
  dateApplied: "2026-12-01",
  status: "offer",
  progress: 100,
  notes: "",
  images: [],
  timeline: { applied: "2026-12-01" },
};

describe("application status timeline", () => {
  it("does not show later checkmarks or dates after moving backward", () => {
    render(
      <ApplicationTimeline
        app={{
          ...app,
          status: "applied",
          progress: 30,
          timeline: {
            applied: "2026-12-02",
            emailConfirmation: "2026-12-02",
            codeAssessment: "2026-12-03",
            interview: "2026-12-03",
            offer: "2026-12-04",
          },
        }}
        saving={false}
        onStatusChange={vi.fn()}
      />,
    );
    for (const name of [
      "Email confirmation received",
      "Code assessment",
      "Interviewing",
      "Offer",
    ]) {
      expect(screen.getByRole("button", { name }).querySelector("svg")).toBeNull();
    }
    expect(screen.getByRole("button", { current: "step" }).textContent).toContain("Applied");
  });

  it("does not infer skipped intermediate stages from an offer", () => {
    render(<ApplicationTimeline app={app} saving={false} onStatusChange={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Email confirmation received" }).querySelector("svg"),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Code assessment" }).querySelector("svg")).toBeNull();
  });

  it("changes status when either new timeline stage is selected", () => {
    const onStatusChange = vi.fn();
    render(
      <ApplicationTimeline
        app={{ ...app, status: "applied" }}
        saving={false}
        onStatusChange={onStatusChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Email confirmation received" }));
    fireEvent.click(screen.getByRole("button", { name: "Code assessment" }));
    expect(onStatusChange.mock.calls).toEqual([["emailConfirmation"], ["codeAssessment"]]);
  });

  it("marks assessment as the current stage", () => {
    render(
      <ApplicationTimeline
        app={{
          ...app,
          status: "codeAssessment",
          progress: 50,
          timeline: { applied: "2026-12-01", codeAssessment: "2026-12-03" },
        }}
        saving={false}
        onStatusChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { current: "step" }).textContent).toContain(
      "Code assessment",
    );
  });
});
