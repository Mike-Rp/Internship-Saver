import { expect, it } from "vitest";
import { STATUS_FLOW, timelineForStatus, type Application } from "./data";

it.each(STATUS_FLOW)("clears every later stage when returning to %s without mutating history", (status) => {
  const timeline: Application["timeline"] = Object.freeze({
    saved: "2026-12-01", applied: "2026-12-02", emailConfirmation: "2026-12-03",
    codeAssessment: "2026-12-04", interview: "2026-12-05", offer: "2026-12-06",
    rejected: "2026-12-07", noreply: "2026-12-08",
  });
  const next = timelineForStatus(timeline, status, "2026-12-15");
  const kept = STATUS_FLOW.slice(0, STATUS_FLOW.indexOf(status) + 1);
  expect(next).toEqual(Object.fromEntries(kept.map((stage) => [stage, timeline[stage]])));
  expect(next).not.toBe(timeline);
  expect(Object.keys(timeline)).toHaveLength(8);
});

it("treats No reply as submitted while clearing later outcomes", () => {
  expect(timelineForStatus({ applied: "2026-12-01", interview: "2026-12-02",
    rejected: "2026-12-03" }, "noreply", "2026-12-15"))
    .toEqual({ applied: "2026-12-01", noreply: "2026-12-15" });
});

it("records rejection without erasing earlier interview history or retaining No reply", () => {
  expect(timelineForStatus({ applied: "2026-12-01", interview: "2026-12-02",
    noreply: "2026-12-03" }, "rejected", "2026-12-15"))
    .toEqual({ applied: "2026-12-01", interview: "2026-12-02", rejected: "2026-12-15" });
});

it("never invents skipped stages or overwrites an existing current-stage date", () => {
  expect(timelineForStatus({ applied: "2026-12-01" }, "offer", "2026-12-15"))
    .toEqual({ applied: "2026-12-01", offer: "2026-12-15" });
  expect(timelineForStatus({ interview: "2026-12-02" }, "interview", "2026-12-15"))
    .toEqual({ interview: "2026-12-02" });
  expect(timelineForStatus({}, "applied")).toEqual({});
});
