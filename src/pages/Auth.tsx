import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Mail,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { useStore } from "../lib/store";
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
  const [email, setEmail] = useState("mikha@example.com");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);
  const shake = useAnimationControls();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Enter your email.";
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "That email doesn't look quite right.";
    if (!password) next.password = "Enter your password.";
    setErrors(next);
    if (Object.keys(next).length) {
      shake.start({ x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.35 } });
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      if (password.toLowerCase() === "wrong") {
        setErrors({ form: "Email and password don't match. Try again." });
        shake.start({ x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.35 } });
        return;
      }
      login(email);
    }, 700);
  };

  return (
    <AuthShell>
      <LogoMark size={44} />
      <h1 className="mt-6 text-[28px] font-semibold">Welcome back</h1>
      <p className="mt-1.5 text-[15px] text-muted">Log in to pick up where you left off.</p>
      <motion.form
        animate={shake}
        onSubmit={submit}
        noValidate
        className="mt-7 flex flex-col gap-4"
      >
        <AnimatePresence initial={false}>
          {errors.form && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={spring}
              className="overflow-hidden"
            >
              <div
                role="alert"
                className="rounded-[12px] bg-red-500/10 px-3.5 py-3 text-sm text-red-700 dark:text-red-300"
              >
                {errors.form}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <TextInput
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@school.edu.ph"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput
            id="password"
            value={password}
            onChange={setPassword}
            error={errors.password}
            autoComplete="current-password"
          />
        </Field>
        <Button type="submit" size="lg" disabled={loading} className="mt-2 w-full">
          {loading ? <LoaderCircle className="size-4 animate-spin" /> : "Log in"}
        </Button>
        <p className="rounded-[12px] bg-subtle px-3.5 py-2.5 text-[13px] text-muted">
          Demo: any email and password works. Use the password{" "}
          <span className="font-mono text-fg">wrong</span> to see the error state.
        </p>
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
  const { navigate, login } = useStore();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [verified, setVerified] = useState(false);
  const [checking, setChecking] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const shake = useAnimationControls();

  const checkCode = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setCodeError("Enter the code you received.");
      return;
    }
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      if (code.trim().toUpperCase() === "INTERN-2026") {
        setCodeError(undefined);
        setVerified(true);
      } else {
        setCodeError("Hmm, that code didn't work. Double-check it or reach out for a new one.");
        shake.start({ x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.35 } });
      }
    }, 600);
  };

  const create = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "What should we call you?";
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "Enter a valid email.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    setErrors(next);
    if (Object.keys(next).length) return;
    login(email, name);
  };

  return (
    <AuthShell>
      <div className="flex size-11 items-center justify-center rounded-[14px] bg-accent-soft text-accent">
        <KeyRound className="size-5" strokeWidth={1.75} />
      </div>
      <h1 className="mt-6 text-[28px] font-semibold">Request access</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
        Internship Saver is invite-only for now. Enter your access code to create an account, or
        contact me to get one.
      </p>

      <motion.form
        animate={shake}
        onSubmit={checkCode}
        noValidate
        className="mt-7 flex flex-col gap-3"
      >
        <Field
          label="Access code"
          htmlFor="code"
          error={codeError}
          hint={verified ? undefined : "Demo code: INTERN-2026"}
        >
          <div className="relative">
            <TextInput
              id="code"
              value={code}
              disabled={verified}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setCodeError(undefined);
              }}
              placeholder="XXXXXX-0000"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              error={codeError}
              className="font-mono tracking-[0.08em] disabled:opacity-100"
            />
            <AnimatePresence>
              {verified && (
                <motion.span
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", bounce: 0.4, duration: 0.5 }}
                  className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-emerald-500 text-white"
                >
                  <Check className="size-3.5" strokeWidth={3} />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </Field>
        {!verified && (
          <Button type="submit" size="lg" disabled={checking} className="w-full">
            {checking ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <>
                Continue <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        )}
      </motion.form>

      <AnimatePresence initial={false}>
        {verified && (
          <motion.form
            onSubmit={create}
            noValidate
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            transition={{ type: "spring", bounce: 0, duration: 0.6 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-4 pt-5">
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                Code accepted. Create your account.
              </p>
              <Field label="Full name" htmlFor="name" error={errors.name}>
                <TextInput
                  id="name"
                  autoComplete="name"
                  placeholder="Mikha Reyes"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={errors.name}
                />
              </Field>
              <Field label="Email" htmlFor="aemail" error={errors.email}>
                <TextInput
                  id="aemail"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@school.edu.ph"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={errors.email}
                />
              </Field>
              <Field
                label="Password"
                htmlFor="apass"
                error={errors.password}
                hint="At least 8 characters."
              >
                <PasswordInput
                  id="apass"
                  value={password}
                  onChange={setPassword}
                  error={errors.password}
                  autoComplete="new-password"
                />
              </Field>
              <Button type="submit" size="lg" className="mt-1 w-full">
                Create account
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="mt-6 flex flex-col items-center gap-0.5 text-sm text-muted">
        <p className="rounded-[12px] bg-subtle px-3.5 py-2.5 text-[13px]">
          Demo only: no account is created and passwords are not verified. Use sample details. Demo
          code: INTERN-2026.
        </p>
        <a
          href="mailto:mikha@example.com?subject=Internship%20Saver%20access%20code"
          className="press inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:text-accent-hover"
        >
          <Mail className="size-4" /> Contact me for a code
        </a>
        <p>
          Already have an account?{" "}
          <button
            onClick={() => navigate("login")}
            className="press inline-flex min-h-11 items-center font-medium text-fg"
          >
            Log in
          </button>
        </p>
      </div>
    </AuthShell>
  );
}
