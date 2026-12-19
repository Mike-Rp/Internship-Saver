# Record and dashboard rules

This describes current behavior in `src/lib/data.ts`, `followUps.ts`, `notes.ts`,
and `export.ts`. It is a maintenance reference, not a list of planned features.

## Application stages

Applications may also have an `applicationType` of `internship` or `job`, separate
from their progress status. New forms default to Internship. Older records without
this field stay unclassified; editing does not infer a type from their role or
company. The Application type selector can change or clear it. It is stored in
the existing application JSON and exported as a readable Application type column.
No database schema migration is required.

| Stored status | Display label | Suggested progress |
| --- | --- | --- |
| `saved` | Saved | 10 |
| `applied` | Applied | 30 |
| `emailConfirmation` | Email confirmation received | 40 |
| `codeAssessment` | Code assessment | 50 |
| `interview` | Interviewing | 60 |
| `offer` | Offer | 100 |
| `rejected` | Rejected | 100 |
| `noreply` | No reply | 30 |

Progress is a separate, manually editable percentage. Selecting a different stage
uses its suggested value. Selecting the existing stage is a no-op, preserving
manual progress. Do not derive status solely from the percentage.

Moving backward in the main flow clears later stage dates and rejection. Stages
may be skipped: an offer does not invent confirmation or assessment dates.
No reply uses Applied's position when clearing later stages. Rejection preserves
earlier recorded stages. Existing dates are retained when a stage already has one.

`dateApplied` is also the saved date for Saved records. Detail, list, and review
screens label it Saved for that status and Applied otherwise. Date-only values
use the local calendar; they are not UTC timestamps.

## Monthly goal and reminders

The monthly goal counts records with a valid `dateApplied` in the current local
calendar month, excluding Saved. It counts submission dates rather than the date
of a later interview or offer. Profile targets are whole numbers from 5 to 60.

Follow-up reminders exclude Saved, Offer, and Rejected. For remaining statuses,
a valid explicit follow-up date takes priority. Without one, only Applied and
No reply fall back to seven calendar days after `dateApplied`. A reminder is due
on or before today unless its application ID is dismissed. Results are ordered
by due date, then submission date. This is an in-app reminder, not an email job.

Note deadlines become urgent from today through three calendar days ahead.
Earlier dates are overdue; four or more days ahead are not urgent. A stored
note reminder is enabled only with a valid deadline and a literal `true` flag.

## Export boundary

The Settings export contains applications only, not notes or image files. The CSV
uses readable status, platform, and setup labels, includes confirmation and
assessment dates, quotes cells, doubles embedded quotes, and uses CRLF row
separators with a UTF-8 BOM. Formula-like cells receive a leading apostrophe,
including when whitespace or supported invisible characters precede the formula.
Keep these protections when changing exported columns.
