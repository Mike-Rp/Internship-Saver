import { X } from "lucide-react";
import { useState } from "react";
import { IconButton, Surface } from "./ui";

type Document = "terms" | "privacy";
const contact = "contact@mail.respiciomikhail.site";
const documents: Record<
  Document,
  { title: string; intro: string; sections: { title: string; body: string }[] }
> = {
  terms: {
    title: "Terms of use",
    intro:
      "Internship Saver is a personal project maintained by Mikhail Respicio. These terms describe how to use the application responsibly.",
    sections: [
      {
        title: "Your personal workspace",
        body: "Use Internship Saver to organize your own job and internship applications, notes, links, and screenshots. The app is a tracking tool; it does not submit applications to employers or guarantee interviews, offers, or employment.",
      },
      {
        title: "Your account",
        body: "Keep your password and invitation code private. Use an email address you control, and make sure the information you enter is accurate. Do not access another person's account or attempt to bypass access controls.",
      },
      {
        title: "Content you add",
        body: "Only upload content you are allowed to use. Avoid including passwords, identity documents, or sensitive information about other people in your notes and screenshots. Do not upload unlawful or harmful content, interfere with the service, or use it to send spam.",
      },
      {
        title: "Availability and external links",
        body: "As a personal project, features and availability may change. Keep separate copies of important application information and check deadlines directly with employers. Linked job listings and websites are operated by third parties and have their own terms.",
      },
      {
        title: "Privacy and questions",
        body: "Read the Privacy notice for information about the data processed by the app. If you have questions about these terms or your account, contact Mikhail Respicio using the email below.",
      },
    ],
  },
  privacy: {
    title: "Privacy notice",
    intro:
      "This notice describes how Internship Saver currently handles information. The project is maintained by Mikhail Respicio, who can be reached using the contact email below.",
    sections: [
      {
        title: "Information used by the app",
        body: "Your account name, email address, sign-in information, application records, notes, links, screenshots, goals, and reminder preferences are processed to provide your account and workspace. Only add information you need for tracking your applications.",
      },
      {
        title: "Public archive submissions",
        body: "The reviewer sees your name or nickname while your listing is pending. If you choose public credit, your name appears on the approved listing until removed. Otherwise it is deleted after review. By default this browser remembers your name after submission. Anyone using this browser profile may see it. Uncheck the remember option to clear the browser copy.",
      },
      {
        title: "Public listing details",
        body: "The form reads screenshots in your browser to suggest text. Check the text and crop out private information. If you keep an image attached when you submit, the reviewer can see it and it becomes public with the approved listing. Removing the screenshot before submitting keeps the text only.",
      },
      {
        title: "Publication and removal",
        body: "When you submit a listing, the archive reviewer can see the role, organization, location, description, type and link. Approved listings become public and can be shared. Declined listings are removed. Keep personal information and private links out of submissions. Contact us to request removal.",
      },
      {
        title: "Storage and service providers",
        body: "Supabase provides authentication, database storage, and private screenshot storage. Vercel hosts the website. These providers may process technical request information to operate their services. Fonts are loaded from Google Fonts, which receives the requests needed to deliver them.",
      },
      {
        title: "Browser storage",
        body: "Session information is stored in your browser to keep you signed in. Your theme preference is also stored locally. Log out when using a shared device, and remember that clearing browser data may sign you out or reset local preferences.",
      },
      {
        title: "Access and screenshots",
        body: "Database and storage access rules are used to restrict workspace access to the signed-in account. Screenshots are displayed through temporary signed links. Anyone with a valid signed link may be able to view the image until the link expires, so avoid sharing these links.",
      },
      {
        title: "Retention and deletion",
        body: "Saved records remain in your account until you delete them or they are removed through account administration. Deleting a record removes it from your workspace, but its uploaded files may remain in storage because multiple records can share an image. Immediate deletion of stored files or provider backups is not guaranteed.",
      },
      {
        title: "Your choices and requests",
        body: "You can edit or delete applications and notes in the app, update your profile in Settings, and export your applications as CSV. To ask about access, correction, account deletion, or removal of retained uploads, email Mikhail Respicio. Account deletion is not currently available as a self-service setting. Do not send your password or invitation code.",
      },
    ],
  },
};

export default function LegalLinks() {
  const [document, setDocument] = useState<Document>("terms");
  const [open, setOpen] = useState(false);
  const content = documents[document];
  const show = (next: Document) => {
    setDocument(next);
    setOpen(true);
  };
  return (
    <>
      <nav aria-label="Legal" className="flex items-center gap-4">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => show("terms")}
          className="press inline-flex min-h-11 items-center text-muted transition-colors hover:text-fg"
        >
          Terms
        </button>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => show("privacy")}
          className="press inline-flex min-h-11 items-center text-muted transition-colors hover:text-fg"
        >
          Privacy
        </button>
      </nav>
      <Surface open={open} onClose={() => setOpen(false)} label={content.title} width={640}>
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-5 py-4 md:px-6">
          <h2 className="text-xl font-semibold tracking-tight text-fg">{content.title}</h2>
          <IconButton
            type="button"
            label="Close legal notice"
            onClick={() => setOpen(false)}
            className="shrink-0 bg-subtle"
          >
            <X aria-hidden className="size-[18px]" />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 text-sm leading-relaxed text-muted md:px-6">
          <p>{content.intro}</p>
          {content.sections.map((section) => (
            <section key={section.title} className="mt-6">
              <h3 className="mb-2 text-[15px] font-semibold text-fg">{section.title}</h3>
              <p>{section.body}</p>
            </section>
          ))}
          <div className="mt-6 rounded-[16px] border border-line bg-subtle p-4">
            <p className="font-medium text-fg">Contact Mikhail Respicio</p>
            <a
              href={`mailto:${contact}`}
              className="press mt-1 inline-flex min-h-11 max-w-full items-center break-all text-accent underline-offset-4 hover:underline"
            >
              {contact}
            </a>
          </div>
        </div>
      </Surface>
    </>
  );
}
