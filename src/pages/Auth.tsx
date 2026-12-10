import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useStore } from "../lib/store";
import { errorMessage } from "../lib/workspace";
import { database } from "../lib/supabase";
import { Button, Field, LogoMark, spring, TextInput, ThemeToggle } from "../components/ui";

function AuthShell({ children }: { children: ReactNode }) {
  const { navigate } = useStore();
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden
        className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]"
      />
      <div
        aria-hidden
        className="absolute top-1/3 left-1/2 -z-10 h-72 w-[520px] -translate-x-1/2 rounded-full bg-accent/12 blur-3xl"
      />
      <header className="pt-safe">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("landing")}
            className="-ml-2 text-muted hover:text-fg"
          >
            <ArrowLeft className="size-4" /> Home
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+32px)] sm:items-center sm:pt-0">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", bounce: 0, duration: 0.6 }}
          className="card w-full max-w-[420px] p-6 shadow-float sm:p-8"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  error,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <TextInput
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        autoComplete={autoComplete}
        placeholder="••••••••"
        className="pr-12"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="press absolute top-0 right-0 flex size-11 items-center justify-center rounded-[12px] text-muted hover:text-fg"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function Login() {
  const { navigate, login } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const shake = useAnimationControls();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await login(email, password);
    } catch (cause) {
      setError(errorMessage(cause));
      shake.start({ x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.35 } });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <AuthShell>
      <LogoMark size={44} />
      <h1 className="mt-6 text-[28px] font-semibold">Welcome back</h1>
      <p className="mt-1.5 text-[15px] text-muted">Log in to pick up where you left off.</p>
      <motion.form animate={shake} onSubmit={submit} className="mt-7 flex flex-col gap-4">
        {error && (
          <p
            role="alert"
            className="rounded-[12px] bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        )}
        <Field label="Email" htmlFor="email">
          <TextInput
            id="email"
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@school.edu.ph"
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput
            id="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
        </Field>
        <Button type="submit" size="lg" disabled={busy || !password} className="mt-2 w-full">
          {busy ? (
            <>
              <LoaderCircle className="size-4 animate-spin" /> Logging in…
            </>
          ) : (
            "Log in"
          )}
        </Button>
      </motion.form>
      <p className="mt-6 text-center text-sm text-muted">
        Don't have access?{" "}
        <button
          onClick={() => navigate("access")}
          className="press inline-flex min-h-11 items-center font-medium text-accent hover:text-accent-hover"
        >
          Request access
        </button>
      </p>
    </AuthShell>
  );
}

export function Access() {
  const { navigate, register } = useStore();
  const [code, setCode] = useState("");
  const [verifiedCode, setVerifiedCode] = useState<string | null>(null);
  const next = verifiedCode !== null && verifiedCode === code.trim().toUpperCase();
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);
  const registeringRef = useRef(false);
  const [codeError, setCodeError] = useState("");
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const checkCode = async (e: FormEvent) => {
    e.preventDefault();
    if (checkingRef.current || registeringRef.current || !code.trim()) return;
    checkingRef.current = true;
    const currentRequest = ++request.current;
    setChecking(true);
    setCodeError("");
    setVerifiedCode(null);
    try {
      const { data, error } = await database().rpc("validate_access_code", {
        p_code: code.trim().toUpperCase(),
      });
      if (currentRequest !== request.current) return;
      if (error) throw error;
      if (data === true) setVerifiedCode(code.trim().toUpperCase());
      else setCodeError("That access code is invalid or no longer active. Check it and try again.");
    } catch {
      if (currentRequest === request.current) {
        setCodeError("We couldn't verify your code. Please try again in a moment.");
      }
    } finally {
      if (currentRequest === request.current) {
        checkingRef.current = false;
        setChecking(false);
      }
    }
  };
  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (registeringRef.current || checkingRef.current || !next) return;
    if (!name.trim() || password.length < 8) {
      setError("Enter your name and a password with at least 8 characters.");
      return;
    }
    registeringRef.current = true;
    setBusy(true);
    setError("");
    try {
      const signedIn = await register(email, password, name, code);
      if (!signedIn) {
        setSent(true);
        setPassword("");
      }
    } catch (cause) {
      const message = errorMessage(cause);
      setError(
        message.includes("Database error saving new user")
          ? "We couldn't create your account. Check your access code or contact the person who invited you."
          : message,
      );
    } finally {
      registeringRef.current = false;
      setBusy(false);
    }
  };
  return (
    <AuthShell>
      <div className="flex size-11 items-center justify-center rounded-[14px] bg-accent-soft text-accent">
        <KeyRound className="size-5" />
      </div>
      <h1 className="mt-6 text-[28px] font-semibold">Request access</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
        Your next opportunity starts here. Use your invitation to create a private workspace.
      </p>
      {sent ? (
        <div role="status" className="mt-6 rounded-[12px] bg-subtle p-4">
          <Check className="mb-2 size-5 text-accent" />
          <p className="font-medium">Check your email</p>
          <p className="mt-1 text-sm text-muted">
            If this address is eligible, you'll receive a confirmation link. Open it to finish
            creating your account, then log in.
          </p>
          <Button variant="secondary" onClick={() => navigate("login")} className="mt-4 w-full">
            Go to login
          </Button>
        </div>
      ) : (
        <>
          <form onSubmit={checkCode} className="mt-7 flex flex-col gap-3">
            <Field
              label="Access code"
              htmlFor="code"
              error={codeError}
              hint="Use the code shared by the person who invited you."
            >
              <TextInput
                id="code"
                required
                maxLength={128}
                disabled={busy}
                value={code}
                error={codeError}
                onChange={(e) => {
                  request.current += 1;
                  checkingRef.current = false;
                  setCode(e.target.value.toUpperCase());
                  setVerifiedCode(null);
                  setChecking(false);
                  setCodeError("");
                  setError("");
                }}
                autoComplete="off"
                spellCheck={false}
                className="font-mono tracking-[0.08em]"
                placeholder="Your invitation code"
              />
            </Field>
            {!next && (
              <Button
                type="submit"
                size="lg"
                disabled={checking || !code.trim()}
                className="w-full"
              >
                {checking ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" /> Checking code…
                  </>
                ) : (
                  <>
                    Continue <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            )}
          </form>
          <AnimatePresence>
            {next && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                transition={spring}
                onSubmit={create}
                className="flex flex-col gap-4 overflow-hidden pt-5"
              >
                <Field label="Full name" htmlFor="name">
                  <TextInput
                    id="name"
                    required
                    maxLength={200}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder="Your name"
                  />
                </Field>
                <Field label="Email" htmlFor="aemail">
                  <TextInput
                    id="aemail"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@school.edu.ph"
                  />
                </Field>
                <Field label="Password" htmlFor="apass" hint="At least 8 characters.">
                  <PasswordInput
                    id="apass"
                    value={password}
                    onChange={setPassword}
                    autoComplete="new-password"
                  />
                </Field>
                {error && (
                  <p
                    role="alert"
                    className="rounded-[12px] bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300"
                  >
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" disabled={busy || !code.trim()} className="w-full">
                  {busy ? (
                    <>
                      <LoaderCircle className="size-4 animate-spin" /> Creating account…
                    </>
                  ) : (
                    "Create account"
                  )}
                </Button>
              </motion.form>
            )}
          </AnimatePresence>
        </>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <button
          onClick={() => navigate("login")}
          className="press inline-flex min-h-11 items-center font-medium text-accent hover:text-accent-hover"
        >
          Log in
        </button>
      </p>
    </AuthShell>
  );
}
