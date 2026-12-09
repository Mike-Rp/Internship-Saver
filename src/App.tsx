import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { lazy, Suspense } from "react";
import { APP_ROUTES, StoreProvider, useStore } from "./lib/store";
import NoteForm from "./components/NoteForm";
import NoteDetail from "./components/NoteDetail";
import AppShell from "./components/AppShell";
import ApplicationForm from "./components/ApplicationForm";
import ApplicationDetail from "./components/ApplicationDetail";
import { Button, Toaster } from "./components/ui";

const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Auth").then((module) => ({ default: module.Login })));
const Access = lazy(() => import("./pages/Auth").then((module) => ({ default: module.Access })));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Applications = lazy(() => import("./pages/Applications"));
const Settings = lazy(() => import("./pages/Settings"));
const Notes = lazy(() => import("./pages/Notes"));

function Routes() {
  const { route, user, loading, loadError, retryLoad, saving, logout } = useStore();
  const inApp = APP_ROUTES.includes(route);
  const top = inApp ? "app" : route;
  if (inApp && loadError)
    return (
      <>
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-2xl font-semibold">Your workspace couldn't load</h1>
          <p role="alert" className="text-muted">
            {loadError}
          </p>
          <Button onClick={retryLoad}>Try again</Button>
          <Button variant="ghost" onClick={logout}>
            Log out
          </Button>
        </main>
        <Toaster />
      </>
    );
  if (inApp && loading)
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center text-muted">
        Loading your workspace…
      </div>
    );
  return (
    <>
      <Suspense
        fallback={
          <div role="status" className="flex min-h-dvh items-center justify-center text-muted">
            Loading workspace…
          </div>
        }
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={top}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            {route === "landing" && <Landing />}
            {route === "login" && <Login />}
            {route === "access" && <Access />}
            {inApp && user && (
              <AppShell>
                {route === "dashboard" && <Dashboard />}
                {route === "applications" && <Applications />}
                {route === "notes" && <Notes />}
                {route === "settings" && <Settings />}
              </AppShell>
            )}
          </motion.div>
        </AnimatePresence>
      </Suspense>
      {user && (
        <>
          <ApplicationDetail />
          <NoteDetail />
          <ApplicationForm />
          <NoteForm />
        </>
      )}
      <Toaster />
      {saving && (
        <div
          role="status"
          className="fixed right-4 bottom-24 z-[100] rounded-full border border-line bg-card px-4 py-2 text-xs text-muted shadow-card md:bottom-4"
        >
          Saving…
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <Routes />
      </StoreProvider>
    </MotionConfig>
  );
}
