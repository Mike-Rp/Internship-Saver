import { ArrowLeft } from "lucide-react";
import ArchiveList from "../components/ArchiveList";
import { Button, Logo, ThemeToggle } from "../components/ui";
import { useStore } from "../lib/store";

export default function Archive() {
  const { navigate } = useStore();
  return (
    <div className="min-h-dvh pb-safe">
      <header className="glass pt-safe border-b border-line">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-6">
          <Logo onClick={() => navigate("landing")} />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 pt-5 pb-16 md:px-6">
        <Button variant="ghost" className="-ml-4 mb-6" onClick={() => navigate("landing")}>
          <ArrowLeft className="size-4" /> Back to home
        </Button>
        <ArchiveList />
      </main>
    </div>
  );
}
