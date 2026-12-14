import type { Application } from "./data";
import type { Note } from "./notes";
import { saveRecord } from "./workspace";

// Compile-only fixtures, checked by pnpm typecheck. Do not invoke or import into the app.
export default function verifyRecordTableTypes(app: Application, note: Note) {
  const savedApp: Promise<Application> = saveRecord("applications", app, "owner");
  const savedNote: Promise<Note> = saveRecord("notes", note, "owner", true);
  // @ts-expect-error Applications cannot be written through the notes table signature.
  saveRecord("notes", app, "owner");
  // @ts-expect-error Notes cannot be written through the applications table signature.
  saveRecord("applications", note, "owner");
  return { savedApp, savedNote };
}
