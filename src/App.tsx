import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { lazy, Suspense } from "react";
import { APP_ROUTES, StoreProvider, useStore } from "./lib/store";
import NoteForm from "./components/NoteForm";
import NoteDetail from "./components/NoteDetail";
import AppShell from "./components/AppShell";
import ApplicationForm from "./components/ApplicationForm";
import ApplicationDetail from "./components/ApplicationDetail";
import { Toaster } from "./components/ui";

const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Auth").then((module) => ({ default: module.Login })));
const Access = lazy(() => import("./pages/Auth").then((module) => ({ default: module.Access })));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Applications = lazy(() => import("./pages/Applications"));
const Settings = lazy(() => import("./pages/Settings"));
const Notes = lazy(() => import("./pages/Notes"));

function Routes() {
  const { route, user } = useStore();
  const inApp = APP_ROUTES.includes(route);
  const top = inApp ? "app" : route;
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
