// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { todayIso, type Application } from "../lib/data";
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

describe("optional application timeline milestones", () => {
  it("does not infer optional milestones from a later application status", () => {
    render(
      <ApplicationTimeline
        app={app}
        saving={false}
        onStatusChange={vi.fn()}
        onMilestoneChange={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Email confirmation received" }).textContent,
    ).toContain("Choose a date");
    expect(screen.getByRole("button", { name: "Code assessment" }).textContent).toContain(
      "Choose a date",
    );
  });

  it("records a milestone date separately from changing status", () => {
    const onMilestoneChange = vi.fn(),
      onStatusChange = vi.fn();
    render(
      <ApplicationTimeline
        app={app}
        saving={false}
        onStatusChange={onStatusChange}
        onMilestoneChange={onMilestoneChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Code assessment" }));
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onMilestoneChange).toHaveBeenCalledWith("codeAssessment", todayIso());
    expect(onStatusChange).not.toHaveBeenCalled();
  });

  it("lets the user remove a recorded optional milestone", () => {
    const onMilestoneChange = vi.fn();
    render(
      <ApplicationTimeline
        app={{ ...app, timeline: { codeAssessment: "2026-12-03" } }}
        saving={false}
        onStatusChange={vi.fn()}
        onMilestoneChange={onMilestoneChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Code assessment" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onMilestoneChange).toHaveBeenCalledWith("codeAssessment", "");
  });
});
