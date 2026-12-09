import { motion } from "motion/react";
import { Download, Lock, LogOut, Minus, Monitor, Moon, Plus, Sun } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useStore, type ThemePref } from "../lib/store";
import { downloadApplications } from "../lib/export";
import { Avatar } from "../components/AppShell";
import { Button, cx, Field, IconButton, spring, TextInput } from "../components/ui";

function Section({
  title,
  desc,
  children,
  i,
}: {
  title: string;
  desc?: string;
  children: ReactNode;
  i: number;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.6, delay: i * 0.06 }}
      className="card p-5 md:p-6"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      {desc && <p className="mt-0.5 text-sm text-muted">{desc}</p>}
      <div className="mt-5">{children}</div>
    </motion.section>
  );
}

function ThemeOption({ value, label, icon }: { value: ThemePref; label: string; icon: ReactNode }) {
  const { themePref, setThemePref } = useStore();
  const active = themePref === value;
  const preview = (dark: boolean) => (
    <div
      className={cx("flex h-full flex-col gap-1.5 p-2.5", dark ? "bg-[#0B0B0C]" : "bg-[#F4F2EE]")}
    >
      <div className={cx("h-2 w-10 rounded-full", dark ? "bg-white/20" : "bg-black/12")} />
      <div className="flex flex-1 gap-1.5">
        <div className={cx("flex-1 rounded-[8px]", dark ? "bg-[#151516]" : "bg-white")} />
        <div className="w-1/3 rounded-[8px] bg-accent" />
      </div>
    </div>
  );
  return (
    <button
      role="radio"
      aria-checked={active}
      onClick={() => setThemePref(value)}
      className="press group flex flex-col gap-2 text-left"
    >
      <div
        className={cx(
          "relative aspect-[4/3] overflow-hidden rounded-[16px] border-2 transition-colors",
          active ? "border-accent" : "border-line group-hover:border-fg/20",
        )}
      >
        {value === "system" ? (
          <div className="grid h-full grid-cols-2">
            {preview(false)}
            {preview(true)}
          </div>
        ) : (
          preview(value === "dark")
        )}
        {active && (
          <motion.span
            layoutId="theme-check"
            transition={spring}
            className="absolute inset-0 rounded-[14px] ring-4 ring-accent-soft"
          />
        )}
      </div>
      <span
        className={cx(
          "flex items-center gap-1.5 text-sm font-medium",
          active ? "text-fg" : "text-muted",
        )}
      >
        {icon} {label}
      </span>
    </button>
  );
}

export default function Settings() {
  const { user, updateUser, logout, toast, goal, setGoal, apps, saving } = useStore();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [err, setErr] = useState<{ name?: string; email?: string }>({});
  const dirty = name !== user?.name || email !== user?.email;

  const saveProfile = async () => {
    if (saving) return;
    const e: typeof err = {};
    if (!name.trim()) e.name = "Name can’t be empty.";
    if (!/^\S+@\S+\.\S+$/.test(email)) e.email = "Enter a valid email.";
    setErr(e);
    if (Object.keys(e).length) return;
    if (!(await updateUser({ name: name.trim(), email }))) return;
    toast("Profile updated");
  };

  return (
    <div className="mx-auto max-w-[760px]">
      <h1 className="text-[32px] font-semibold md:text-[40px]">Settings</h1>
      <p className="mt-1 text-sm text-muted">Your profile, appearance, and data.</p>

      <div className="mt-6 flex flex-col gap-4 md:mt-8">
        <Section title="Profile" i={0}>
          <div className="mb-5 flex items-center gap-4">
            <Avatar name={name || "M"} size={56} />
            <div>
              <p className="font-semibold">{user?.name}</p>
              <p className="text-sm text-muted">Your internship workspace</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="s-name" error={err.name}>
              <TextInput
                id="s-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={err.name}
                autoComplete="name"
              />
            </Field>
            <Field label="Email" htmlFor="s-email" error={err.email}>
              <TextInput
                id="s-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={err.email}
                autoComplete="email"
              />
            </Field>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={saveProfile} disabled={!dirty || saving} className="w-full sm:w-auto">
              Save profile
            </Button>
          </div>
        </Section>

        <Section title="Appearance" desc="System follows your device setting." i={1}>
          <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
            <ThemeOption value="light" label="Light" icon={<Sun className="size-4" />} />
            <ThemeOption value="dark" label="Dark" icon={<Moon className="size-4" />} />
            <ThemeOption value="system" label="System" icon={<Monitor className="size-4" />} />
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-[16px] bg-subtle p-3.5">
            <span className="size-8 shrink-0 rounded-full bg-accent shadow-[0_0_0_4px_var(--accent-soft)]" />
            <div className="flex-1">
              <p className="text-sm font-medium">Accent color</p>
              <p className="text-xs text-muted">
                Orange, always. It keeps things calm and consistent.
              </p>
            </div>
            <Lock className="size-4 text-muted" />
          </div>
        </Section>

        <Section title="Goal" desc="How many applications you're aiming for this month." i={2}>
          <div className="flex items-center justify-between rounded-[16px] bg-subtle p-2 pl-4">
            <span className="text-sm font-medium">Target applications</span>
            <div className="flex items-center gap-1">
              <IconButton
                label="Decrease goal"
                onClick={() => setGoal(Math.max(5, goal - 5))}
                className="bg-card"
              >
                <Minus className="size-4" />
              </IconButton>
              <span className="w-10 text-center text-lg font-semibold tabular-nums">{goal}</span>
              <IconButton
                label="Increase goal"
                onClick={() => setGoal(Math.min(60, goal + 5))}
                className="bg-card"
              >
                <Plus className="size-4" />
              </IconButton>
            </div>
          </div>
        </Section>

        <Section title="Data" i={3}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              onClick={() => {
                downloadApplications(apps);
                toast("Applications exported");
              }}
              className="flex-1"
            >
              <Download className="size-4" /> Export applications
            </Button>
            <Button
              variant="secondary"
              onClick={logout}
              className="flex-1 text-red-600 dark:text-red-400"
            >
              <LogOut className="size-4" /> Log out
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted">
            Your applications, notes, and screenshots are saved to your private account.
          </p>
        </Section>
      </div>
    </div>
  );
}
