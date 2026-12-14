import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Heart,
  Menu,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi, getMe, type Role } from "@/lib/api";
import { initials } from "@/lib/utils";
import { Button } from "@/components/ui";

function Logo() {
  return (
    <Link
      to="/"
      className="group flex items-center gap-2.5"
      aria-label="ResourceHub home"
    >
      <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-slate-950 text-white shadow-lg shadow-slate-950/10 transition-transform group-hover:-rotate-3">
        <BookOpen size={19} strokeWidth={2.5} />
      </span>
      <span className="font-display text-[17px] font-extrabold tracking-[-0.04em] text-slate-950">
        Resource<span className="text-sky-600">Hub</span>
      </span>
    </Link>
  );
}

function rolePath(role?: Role): string {
  if (role === "ADMIN") return "/admin";
  if (role === "MODERATOR") return "/moderation";
  return "/member";
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signOutPending, setSignOutPending] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [darkMode, setDarkMode] = useState(
    () => window.localStorage.getItem("resourcehub-theme") === "dark",
  );
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    retry: false,
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.style.colorScheme = darkMode ? "dark" : "light";
    window.localStorage.setItem(
      "resourcehub-theme",
      darkMode ? "dark" : "light",
    );
  }, [darkMode]);

  const signOut = async () => {
    setSignOutPending(true);
    setSignOutError("");
    try {
      await authApi.signOut();
      queryClient.clear();
      setOpen(false);
      setSignOutOpen(false);
      navigate("/", { replace: true });
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not sign out. Please try again.");
    } finally {
      setSignOutPending(false);
    }
  };

  const openSignOutDialog = () => {
    setSignOutError("");
    setSignOutOpen(true);
    setOpen(false);
  };

  const links = [
    { to: "/browse", label: "Browse library" },
    { to: "/submit", label: "Share a resource" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-[#f8fafc]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav
          className="hidden items-center gap-7 lg:flex"
          aria-label="Primary navigation"
        >
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `text-sm font-semibold transition-colors ${isActive ? "text-sky-600" : "text-slate-600 hover:text-slate-950"}`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">
          <ThemeToggle
            darkMode={darkMode}
            onToggle={() => setDarkMode((current) => !current)}
          />
          {user && (
            <Link
              to="/member?tab=favorites"
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-600 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              aria-label="My favorites"
              title="My favorites"
            >
              <Heart size={18} />
            </Link>
          )}
          <div className="hidden items-center gap-2.5 lg:flex">
            {user ? (
              <>
                <Link
                  to={rolePath(user.role)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-white"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700">
                    {initials(user.name, user.email)}
                  </span>
                  <span className="max-w-24 truncate">
                    {user.name || user.email.split("@")[0]}
                  </span>
                </Link>
                <Button variant="ghost" size="sm" onClick={openSignOutDialog}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/sign-in"
                  className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:text-slate-950"
                >
                  Sign in
                </Link>
                <Link to="/sign-up">
                  <Button size="sm">
                    Join the hub <ArrowUpRight size={15} />
                  </Button>
                </Link>
              </>
            )}
          </div>
          <button
            onClick={() => setOpen(!open)}
            className="grid h-10 w-10 place-items-center rounded-xl text-slate-700 hover:bg-white lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-slate-200 bg-white px-5 py-4 lg:hidden">
          <nav className="grid gap-1" aria-label="Mobile navigation">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  to={rolePath(user.role)}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  My dashboard
                </Link>
                <button
                  onClick={openSignOutDialog}
                  className="rounded-xl px-3 py-3 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/sign-in"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Sign in
                </Link>
                <Link
                  to="/sign-up"
                  onClick={() => setOpen(false)}
                  className="mt-2"
                >
                  <Button className="w-full">Join the hub</Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
      {signOutOpen && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/45 p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !signOutPending)
              setSignOutOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="sign-out-title"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h2 id="sign-out-title" className="font-display text-xl font-bold text-slate-950">
              Sign out of ResourceHub?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              You can sign in again whenever you need your member workspace.
            </p>
            {signOutError && (
              <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
                {signOutError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={signOutPending}
                onClick={() => setSignOutOpen(false)}
              >
                Cancel
              </Button>
              <Button variant="danger" loading={signOutPending} onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </section>
        </div>
      )}
    </header>
  );
}

function ThemeToggle({
  darkMode,
  onToggle,
}: {
  darkMode: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="grid h-10 w-10 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
      aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
      title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
    >
      {darkMode ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-18">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-5 max-w-xs text-sm leading-6 text-slate-500">
              A thoughtful home for the files, links, and shared knowledge that
              keep your community moving.
            </p>
            <div className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              <ShieldCheck size={15} className="text-emerald-600" /> Community
              reviewed
            </div>
          </div>
          <FooterColumn
            title="Explore"
            links={[
              ["Browse library", "/browse"],
              ["Categories", "/browse#categories"],
              ["Latest additions", "/browse?sort=latest"],
            ]}
          />
          <FooterColumn
            title="Contribute"
            links={[
              ["Share a resource", "/submit"],
              ["How it works", "/#how-it-works"],
              ["Sign in", "/sign-in"],
            ]}
          />
          <FooterColumn
            title="Your space"
            links={[
              ["Member dashboard", "/member"],
              ["My favorites", "/member?tab=favorites"],
              ["My uploads", "/member?tab=uploads"],
            ]}
          />
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} ResourceHub. Built for useful sharing.
          </span>
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Private
            by design
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: string[][] }) {
  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
        {title}
      </h3>
      <div className="mt-4 grid gap-3">
        {links.map(([label, to]) => (
          <Link
            key={to}
            to={to}
            className="w-fit text-sm font-medium text-slate-600 transition hover:text-sky-600"
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-950">
      <Header />
      {children}
      <Footer />
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-sky-600">
          <Sparkles size={14} /> {eyebrow}
        </div>
        <h2 className="font-display text-3xl font-extrabold tracking-[-0.045em] text-slate-950 sm:text-4xl">
          {title}
        </h2>
        {description && (
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    retry: false,
  });
  if (isLoading)
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-sky-600" />
      </div>
    );
  if (!data)
    return (
      <div className="mx-auto grid max-w-lg place-items-center px-5 py-24 text-center">
        <UserRound size={40} className="text-sky-500" />
        <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight">
          Sign in to continue
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          This part of ResourceHub is reserved for community members.
        </p>
        <Link to="/sign-in" className="mt-6">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  return <>{children}</>;
}

export function MobileFilterButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" className="lg:hidden" onClick={onClick}>
      <Search size={16} /> Filters <ChevronDown size={15} />
    </Button>
  );
}

export function SuccessMark() {
  return (
    <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-100 text-emerald-700">
      <Check size={18} />
    </span>
  );
}

export function PlusButton({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="fixed bottom-5 right-5 z-30 grid h-12 w-12 place-items-center rounded-2xl bg-slate-950 text-white shadow-xl shadow-slate-950/20 transition hover:-translate-y-1 md:hidden"
    >
      <Plus size={20} />
    </Link>
  );
}
