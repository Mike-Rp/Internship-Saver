// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ArchiveList from "../components/ArchiveList";
import { readListingText } from "../lib/listingOcr";
import { listingSource } from "../lib/archive";
import { StoreProvider, useStore } from "../lib/store";
import Archive from "./Archive";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../lib/listingOcr", () => ({ readListingText: vi.fn() }));
vi.mock("../lib/listingImage", () => ({
  listingImage: async (file: File) => "preview-" + file.name,
}));
const entries = [
  {
    id: "asti-research",
    type: "internship",
    organization: "DOST-ASTI",
    title: "Research and development internships",
    location: "Quezon City, Philippines",
    url: "https://asti.dost.gov.ph/Careers/",
    details: "Public listing",
    pending: false,
  },
  {
    id: "accenture-technology-manila",
    type: "job",
    organization: "Accenture",
    title: "Entry Level Technology",
    location: "Manila, Philippines",
    url: "https://www.accenture.com/ph-en/careers/jobdetails?id=R00343169_en&title=Entry+Level+Technology+-+for+MANILA+Recruitment+Hub+applications+only",
    details: "Public listing",
    pending: false,
  },
  {
    id: "explore-microsoft",
    type: "internship",
    organization: "Microsoft",
    title: "Explore Microsoft",
    location: "India and United States",
    url: "https://careers.microsoft.com/v2/global/en/exploremicrosoft",
    details: "Public listing",
    pending: false,
  },
  {
    id: "iscale-manual-qa",
    type: "job",
    organization: "iScale Solutions",
    title: "Junior Manual QA",
    location: "Cebu City, Philippines",
    url: "https://jobs.smartrecruiters.com/IScaleSolutions/102465085-jr-manual-qa",
    details: "Public listing",
    pending: false,
  },
  {
    id: "unicef-internships",
    type: "internship",
    organization: "UNICEF",
    title: "Humanitarian internships",
    location: "Worldwide",
    url: "https://www.unicef.org/careers/internships",
    details: "Public listing",
    pending: false,
  },
];
vi.mock("../lib/supabase", () => ({ supabase: null, database: () => ({ rpc }) }));
beforeEach(() => {
  localStorage.removeItem("is-archive-submitter");
  rpc.mockReset().mockResolvedValue({ data: { reviewer: false, entries } });
  window.location.hash = "#/archive";
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function PublicView() {
  const { route } = useStore();
  return route === "archive" ? <Archive /> : <ArchiveList preview />;
}

it("opens program details and official links from the preview and navigates without login", async () => {
  window.location.hash = "#/landing";
  const { container } = render(<PublicView />, { wrapper: StoreProvider });
  await screen.findByText("DOST-ASTI");
  expect(container.querySelectorAll("summary")).toHaveLength(3);
  expect(screen.getByText("Source: asti.dost.gov.ph")).toBeTruthy();
  fireEvent.click(screen.getByText("DOST-ASTI"));
  const link = screen.getByRole("link", { name: /Visit DOST-ASTI/ });
  expect(link.getAttribute("href")).toBe("https://asti.dost.gov.ph/Careers/");
  expect(link.getAttribute("rel")).toContain("noopener");
  fireEvent.click(screen.getByText("View full archive"));
  expect(window.location.hash).toBe("#/archive");
  await screen.findByText("UNICEF");
  expect(container.querySelectorAll("summary").length).toBeGreaterThan(3);
  fireEvent.click(screen.getByText("Back to home"));
  expect(window.location.hash).toBe("#/landing");
});

it.each([
  ["https://ph.linkedin.com/jobs/view/123", "LinkedIn"],
  ["https://ph.jobstreet.com/job/123", "JobStreet"],
  ["https://linkedin.com.example.org/jobs", "linkedin.com.example.org"],
])("displays the source for %s", (url, label) => {
  expect(listingSource(url).label).toBe(label);
});

it("finds listings by source from a shared search", async () => {
  window.location.hash = "#/archive?q=smartrecruiters";
  render(<PublicView />, { wrapper: StoreProvider });
  expect(await screen.findByText("Source: SmartRecruiters")).toBeTruthy();
  expect(screen.getByText("iScale Solutions")).toBeTruthy();
  expect(screen.queryByText("Accenture")).toBeNull();
});

it("loads a direct archive link as a guest and supports search and reset", async () => {
  window.location.hash = "#/archive";
  render(<PublicView />, { wrapper: StoreProvider });
  const input = await screen.findByRole("searchbox");
  fireEvent.change(input, { target: { value: "  quEZon  " } });
  expect(screen.getByText("DOST-ASTI")).toBeTruthy();
  expect(screen.queryByText("UNICEF")).toBeNull();
  fireEvent.change(input, { target: { value: "xyzxyz" } });
  fireEvent.click(screen.getByText("Clear search"));
  expect(screen.getByText("UNICEF")).toBeTruthy();
});

it("shares filtered results separately from the entire archive without unrelated URL parameters", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  window.history.replaceState(null, "", "/?unrelated=1#/archive");
  render(<PublicView />, { wrapper: StoreProvider });
  fireEvent.click(await screen.findByRole("radio", { name: "Jobs" }));
  expect(screen.queryByText("DOST-ASTI")).toBeNull();
  expect(screen.getByText("Accenture")).toBeTruthy();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Cebu City" } });
  expect(screen.queryByText("Accenture")).toBeNull();
  fireEvent.click(screen.getByText("Copy results link"));
  fireEvent.click(screen.getByText("Copy full archive link"));
  expect(writeText.mock.calls).toEqual([
    [window.location.origin + "/#/archive?type=job&q=Cebu+City"],
    [window.location.origin + "/#/archive"],
  ]);
  await screen.findByText("iScale Solutions");
  cleanup();
  render(<PublicView />, { wrapper: StoreProvider });
  expect((await screen.findByRole("radio", { name: "Jobs" })).getAttribute("aria-checked")).toBe(
    "true",
  );
  expect(screen.getByText("iScale Solutions")).toBeTruthy();
  expect(screen.queryByText("Accenture")).toBeNull();
});

it("opens an individual shared listing and offers manual copying when clipboard access fails", async () => {
  window.location.hash = "#/archive?listing=accenture-technology-manila";
  const { container } = render(<PublicView />, { wrapper: StoreProvider });
  await screen.findByText("Accenture");
  expect(container.querySelectorAll("details[open]")).toHaveLength(1);
  expect(screen.getByText("Job")).toBeTruthy();
  expect(screen.queryByText("Microsoft")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Copy listing link" }));
  expect(
    await screen.findByDisplayValue(
      window.location.origin + "/#/archive?listing=accenture-technology-manila",
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByText("View full archive"));
  expect(screen.getAllByText("Internship").length).toBeGreaterThan(0);
});

it("shows public credit before opening details and toggles multiline descriptions", async () => {
  rpc.mockResolvedValue({
    data: {
      reviewer: false,
      entries: [
        { ...entries[0], contributorName: "Mike", details: "First line\nMore information" },
        entries[1],
      ],
    },
  });
  render(<PublicView />, { wrapper: StoreProvider });
  expect((await screen.findByText("Mike")).closest("summary")).toBeTruthy();
  fireEvent.click(screen.getByText("DOST-ASTI"));
  const toggle = screen.getByText("See more");
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle);
  expect(screen.getByText("See less").getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
});

it("shows screenshot counts before and during gallery loading", async () => {
  rpc.mockResolvedValueOnce({
    data: {
      reviewer: false,
      entries: [1, 3, 0].map((imageCount, i) => ({
        ...entries[i],
        hasImage: imageCount > 0,
        imageCount,
      })),
    },
  });
  const { container } = render(<PublicView />, { wrapper: StoreProvider });
  await screen.findByText("DOST-ASTI");
  container.querySelectorAll("summary").forEach((summary) => fireEvent.click(summary));
  expect(screen.getByText("View 1 screenshot")).toBeTruthy();
  expect(screen.queryByText("View 0 screenshots")).toBeNull();
  expect(rpc).toHaveBeenCalledOnce();
  rpc.mockReturnValueOnce(new Promise(() => {}));
  fireEvent.click(screen.getByText("View 3 screenshots"));
  expect(
    screen.getByRole("button", { name: /Loading 3 screenshots/ }).getAttribute("aria-busy"),
  ).toBe("true");
});

it("keeps pending entries off the public page even when the response includes them", async () => {
  rpc.mockResolvedValue({
    data: { reviewer: true, entries: [entries[0], { ...entries[1], pending: true }] },
  });
  render(<PublicView />, { wrapper: StoreProvider });
  await screen.findByText("DOST-ASTI");
  expect(screen.queryByText("Accenture")).toBeNull();
  expect(screen.queryByText("Approve")).toBeNull();
  expect(rpc).toHaveBeenCalledWith("read_archive", { p_manage: false });
});

it("protects the draft from missed file drops and scans files dropped on AI autofill", async () => {
  vi.mocked(readListingText).mockReset().mockResolvedValue("Position: Analyst");
  const view = render(<PublicView />, { wrapper: StoreProvider });
  fireEvent.click(await screen.findByText("Submit a listing"));
  const files = [new File(["image"], "listing.png", { type: "image/png" })];
  const transfer = { dataTransfer: { files, types: ["Files"] } };
  expect(fireEvent.dragOver(document.body, transfer)).toBe(false);
  expect(fireEvent.drop(document.body, transfer)).toBe(false);
  expect(readListingText).not.toHaveBeenCalled();
  const target = screen.getByRole("button", { name: /for AI autofill/ });
  expect(fireEvent.dragOver(target, transfer)).toBe(false);
  expect(screen.getByText("Drop to autofill")).toBeTruthy();
  expect(fireEvent.drop(target, transfer)).toBe(false);
  await screen.findByDisplayValue("Analyst");
  expect(readListingText).toHaveBeenCalledOnce();
  view.unmount();
  expect(fireEvent.drop(document.body, transfer)).toBe(true);
});

it("keeps bottom uploads, drops and pastes separate from AI autofill", async () => {
  vi.mocked(readListingText).mockClear();
  vi.mocked(readListingText).mockResolvedValue("Position: Designer\nCompany: Bright Studio");
  render(<PublicView />, { wrapper: StoreProvider });
  fireEvent.click(await screen.findByText("Submit a listing"));
  const files = [new File(["image"], "extra.png", { type: "image/png" })];
  const drop = screen.getByRole("button", { name: /Drop screenshots/ });
  const attachment = screen.getByLabelText("Listing screenshot");
  const pick = vi.spyOn(attachment, "click");
  fireEvent.click(drop);
  expect(pick).toHaveBeenCalledOnce();
  fireEvent.change(attachment, { target: { files } });
  await screen.findByText("1 / 8 attachments");
  fireEvent.drop(drop, { dataTransfer: { files } });
  await screen.findByText("2 / 8 attachments");
  fireEvent.paste(screen.getByLabelText("Details"), { clipboardData: { files } });
  await screen.findByText("3 / 8 attachments");
  expect(readListingText).not.toHaveBeenCalled();
  expect((screen.getByLabelText("Position") as HTMLInputElement).value).toBe("");
  fireEvent.change(screen.getByLabelText("Screenshots for AI autofill"), {
    target: { files: [new File(["image"], "post.png", { type: "image/png" })] },
  });
  await screen.findByDisplayValue("Designer");
  expect(readListingText).toHaveBeenCalledWith(
    ["preview-post.png"],
    expect.anything(),
    expect.any(Function),
  );
  fireEvent.change(attachment, { target: { files } });
  await screen.findByText("5 / 8 attachments");
  expect(readListingText).toHaveBeenCalledOnce();
  expect(screen.queryByText(/Suggestions added/)).toBeNull();
});

it("preserves the draft after a failure and confirms review only after a successful retry", async () => {
  render(<PublicView />, { wrapper: StoreProvider });
  await screen.findByText("DOST-ASTI");
  fireEvent.click(screen.getByText("Submit a listing"));
  fireEvent.click(screen.getByRole("radio", { name: "Job" }));
  for (const [field, value] of Object.entries({
    "Your name or nickname": "  Jo  ",
    Position: " Designer ",
    "Company or organization": "Test",
    "Location or remote": "Remote",
    "Public listing link": "javascript:bad",
    Details: "Design products",
  })) {
    fireEvent.change(screen.getByLabelText(field), { target: { value } });
  }
  fireEvent.click(screen.getByText("Submit for review"));
  expect(screen.getByRole("alert").textContent).toContain("HTTP");
  fireEvent.change(screen.getByLabelText("Public listing link"), {
    target: { value: "example.org/post" },
  });
  rpc.mockResolvedValueOnce({ error: { code: "500" } });
  fireEvent.click(screen.getByText("Submit for review"));
  await screen.findByText(/couldn't be submitted/);
  expect(localStorage.getItem("is-archive-submitter")).toBeNull();
  expect((screen.getByLabelText("Position") as HTMLInputElement).value).toBe(" Designer ");
  fireEvent.click(screen.getByText("Submit for review"));
  await screen.findByText(/Your job listing is in review/);
  expect(rpc).toHaveBeenLastCalledWith("submit_archive", {
    p_submitter_name: "Jo",
    p_title: "Designer",
    p_type: "job",
    p_organization: "Test",
    p_location: "Remote",
    p_details: "Design products",
    p_url: "https://example.org/post",
  });
  cleanup();
  render(<PublicView />, { wrapper: StoreProvider });
  fireEvent.click(await screen.findByText("Submit a listing"));
  expect(screen.getByDisplayValue("Jo")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Remember my name in this browser"));
  expect(localStorage.getItem("is-archive-submitter")).toBeNull();
});

it("updates the review count automatically and pauses checks in hidden tabs", async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  try {
    rpc
      .mockResolvedValueOnce({ data: { reviewer: true, entries: [] } })
      .mockResolvedValue({ data: { reviewer: true, entries: [{ ...entries[0], pending: true }] } });
    const view = render(<ArchiveList workspace />, { wrapper: StoreProvider });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByText("Refresh")).toBeNull();
    expect(screen.getByText("In review (0)")).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(screen.getByText("In review (1)")).toBeTruthy();
    hidden.mockReturnValue(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(rpc).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(false);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(rpc).toHaveBeenCalledTimes(3);
    view.unmount();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(rpc).toHaveBeenCalledTimes(3);
  } finally {
    hidden.mockRestore();
    vi.useRealTimers();
  }
});

it("lets the reviewer approve a pending listing and requires confirmation to delete", async () => {
  window.location.hash = "#/archives";
  rpc
    .mockResolvedValueOnce({
      data: { reviewer: true, entries: [{ ...entries[0], pending: true, submitterName: "Jo" }] },
    })
    .mockResolvedValueOnce({ error: null })
    .mockResolvedValueOnce({ data: { reviewer: true, entries: [entries[0]] } });
  render(<ArchiveList workspace />, { wrapper: StoreProvider });
  fireEvent.click(await screen.findByText("In review (1)"));
  fireEvent.click(screen.getByText("DOST-ASTI"));
  expect(screen.getByText("Jo")).toBeTruthy();
  expect(screen.queryByText("Copy listing link")).toBeNull();
  fireEvent.click(screen.getByText("Approve"));
  await screen.findByText("In review (0)");
  expect(rpc).toHaveBeenCalledWith("moderate_archive", {
    p_action: "approve",
    p_id: "asti-research",
  });
  fireEvent.click(screen.getByText("Published"));
  fireEvent.click(await screen.findByText("DOST-ASTI"));
  fireEvent.click(screen.getByText("Delete"));
  expect(screen.getByText("Delete listing?")).toBeTruthy();
  expect(rpc).not.toHaveBeenCalledWith("moderate_archive", {
    p_action: "delete",
    p_id: "asti-research",
  });
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
  expect(rpc).toHaveBeenCalledWith("moderate_archive", {
    p_action: "delete",
    p_id: "asti-research",
  });
});

it("keeps editing out of ordinary workspaces", async () => {
  render(<ArchiveList workspace />, { wrapper: StoreProvider });
  fireEvent.click(await screen.findByText("DOST-ASTI"));
  expect(screen.queryByText("Edit")).toBeNull();
});

it.each([true, false])(
  "edits in place and retries without resubmitting (pending %s)",
  async (pending) => {
    const row = { ...entries[1], pending };
    rpc
      .mockResolvedValueOnce({ data: { reviewer: true, entries: [row] } })
      .mockResolvedValueOnce({ error: { code: "23505" } })
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValue({
        data: { reviewer: true, entries: [{ ...row, title: "Updated role" }] },
      });
    render(<ArchiveList workspace />, { wrapper: StoreProvider });
    if (pending) fireEvent.click(await screen.findByText("In review (1)"));
    fireEvent.click(await screen.findByText(row.organization));
    fireEvent.click(screen.getByText("Edit"));
    expect(screen.queryByText("Your name or nickname")).toBeNull();
    fireEvent.change(screen.getByDisplayValue(row.title), { target: { value: " Updated role " } });
    fireEvent.click(screen.getByText("Save changes"));
    await screen.findByText("This link has already been submitted.");
    expect((screen.getByDisplayValue("Updated role") as HTMLInputElement).value).toBe(
      " Updated role ",
    );
    fireEvent.click(screen.getByText("Save changes"));
    await screen.findByText("Updated role");
    expect(rpc).toHaveBeenNthCalledWith(3, "edit_archive", {
      p_id: row.id,
      p_pending: pending,
      p_title: "Updated role",
      p_type: row.type,
      p_location: row.location,
      p_url: row.url,
      p_organization: row.organization,
      p_details: row.details,
    });
  },
);
