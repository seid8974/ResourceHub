import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { authApi, ApiError } from "@/lib/api";
import { Alert, Button, Field, Input } from "@/components/ui";
import { PageFrame } from "@/components/layout";

const signInSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
const signUpSchema = z
  .object({
    name: z.string().min(2, "Enter your name."),
    email: z.string().email("Enter a valid email address."),
    password: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
type SignInValues = z.infer<typeof signInSchema>;
type SignUpValues = z.infer<typeof signUpSchema>;

export function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState("");
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const submit = async (values: SignInValues) => {
    setServerError("");
    try {
      await authApi.signIn(values);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      const from =
        typeof location.state === "object" &&
        location.state &&
        "from" in location.state
          ? String(location.state.from)
          : "/member";
      navigate(from);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "We could not sign you in. Please try again.",
      );
    }
  };
  return (
    <AuthLayout
      title="Welcome back"
      description="Pick up where you left off in the community library."
    >
      <form onSubmit={form.handleSubmit(submit)} className="grid gap-5">
        <Field label="Email" error={form.formState.errors.email?.message}>
          <div className="relative">
            <Mail size={17} className="absolute left-3 top-3 text-slate-400" />
            <Input
              {...form.register("email")}
              type="email"
              placeholder="you@example.com"
              className="pl-10"
              autoComplete="email"
            />
          </div>
        </Field>
        <Field label="Password" error={form.formState.errors.password?.message}>
          <div className="relative">
            <LockKeyhole
              size={17}
              className="absolute left-3 top-3 text-slate-400"
            />
            <Input
              {...form.register("password")}
              type="password"
              placeholder="Your password"
              className="pl-10"
              autoComplete="current-password"
            />
          </div>
        </Field>
        <div className="-mt-2 flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-bold text-sky-600 hover:text-sky-700"
          >
            Forgot password?
          </Link>
        </div>
        {serverError && <Alert>{serverError}</Alert>}
        <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
          Sign in <ArrowRight size={17} />
        </Button>
      </form>
      <p className="mt-7 text-center text-sm text-slate-500">
        New to ResourceHub?{" "}
        <Link
          to="/sign-up"
          className="font-bold text-sky-600 hover:text-sky-700"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

export function SignUpPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState("");
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  const submit = async (values: SignUpValues) => {
    setServerError("");
    try {
      await authApi.signUp({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/member");
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "We could not create your account. Please try again.",
      );
    }
  };
  return (
    <AuthLayout
      title="Make the library better"
      description="Join your community and keep useful things within reach."
    >
      <form onSubmit={form.handleSubmit(submit)} className="grid gap-5">
        <Field label="Your name" error={form.formState.errors.name?.message}>
          <div className="relative">
            <UserRound
              size={17}
              className="absolute left-3 top-3 text-slate-400"
            />
            <Input
              {...form.register("name")}
              placeholder="Alex Morgan"
              className="pl-10"
              autoComplete="name"
            />
          </div>
        </Field>
        <Field label="Email" error={form.formState.errors.email?.message}>
          <div className="relative">
            <Mail size={17} className="absolute left-3 top-3 text-slate-400" />
            <Input
              {...form.register("email")}
              type="email"
              placeholder="you@example.com"
              className="pl-10"
              autoComplete="email"
            />
          </div>
        </Field>
        <Field
          label="Password"
          hint="At least 8 characters"
          error={form.formState.errors.password?.message}
        >
          <div className="relative">
            <LockKeyhole
              size={17}
              className="absolute left-3 top-3 text-slate-400"
            />
            <Input
              {...form.register("password")}
              type="password"
              placeholder="Create a password"
              className="pl-10"
              autoComplete="new-password"
            />
          </div>
        </Field>
        <Field
          label="Confirm password"
          error={form.formState.errors.confirmPassword?.message}
        >
          <Input
            {...form.register("confirmPassword")}
            type="password"
            placeholder="Repeat your password"
            autoComplete="new-password"
          />
        </Field>
        {serverError && <Alert>{serverError}</Alert>}
        <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
          Create account <ArrowRight size={17} />
        </Button>
      </form>
      <p className="mt-7 text-center text-sm text-slate-500">
        Already a member?{" "}
        <Link
          to="/sign-in"
          className="font-bold text-sky-600 hover:text-sky-700"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState("");
  const form = useForm<{ email: string }>({
    resolver: zodResolver(
      z.object({ email: z.string().email("Enter a valid email address.") }),
    ),
    defaultValues: { email: "" },
  });
  const submit = async ({ email }: { email: string }) => {
    setServerError("");
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "We could not send that request. Please try again.",
      );
    }
  };
  return (
    <AuthLayout
      title="Reset your password"
      description="We will send a secure reset link to your email address."
    >
      {sent ? (
        <div className="grid justify-items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <Check size={24} />
          </span>
          <h2 className="mt-5 font-display text-xl font-bold">
            Check your inbox
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            If an account exists for that email, a reset link is on its way.
          </p>
          <Link to="/sign-in" className="mt-6">
            <Button>Back to sign in</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(submit)} className="grid gap-5">
          <Field label="Email" error={form.formState.errors.email?.message}>
            <Input
              {...form.register("email")}
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </Field>
          {serverError && <Alert>{serverError}</Alert>}
          <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
            Send reset link <ArrowRight size={17} />
          </Button>
          <Link
            to="/sign-in"
            className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-950"
          >
            <ArrowLeft size={15} /> Back to sign in
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(128, "Use no more than 128 characters."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const invalidToken = searchParams.has("error") || !token;
  const [serverError, setServerError] = useState("");
  const [complete, setComplete] = useState(false);
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const submit = async ({ password }: ResetPasswordValues) => {
    if (!token) return;
    setServerError("");
    try {
      await authApi.resetPassword(token, password);
      setComplete(true);
      window.history.replaceState(null, "", "/reset-password");
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "We could not reset your password. Request a new reset link and try again.",
      );
    }
  };

  return (
    <AuthLayout
      title="Choose a new password"
      description="Set a new password for your ResourceHub account."
    >
      {complete ? (
        <div className="grid justify-items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <Check size={24} />
          </span>
          <h2 className="mt-5 font-display text-xl font-bold">Password updated</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Your password was changed. Sign in with your new password.
          </p>
          <Link to="/sign-in" className="mt-6">
            <Button>Back to sign in</Button>
          </Link>
        </div>
      ) : invalidToken ? (
        <div className="grid justify-items-center text-center">
          <Alert>This password reset link is invalid or expired. Request a new one.</Alert>
          <Link to="/forgot-password" className="mt-6">
            <Button>Request another link</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(submit)} className="grid gap-5">
          <Field
            label="New password"
            hint="8 to 128 characters"
            error={form.formState.errors.password?.message}
          >
            <Input
              {...form.register("password")}
              type="password"
              autoComplete="new-password"
              placeholder="Create a new password"
            />
          </Field>
          <Field
            label="Confirm new password"
            error={form.formState.errors.confirmPassword?.message}
          >
            <Input
              {...form.register("confirmPassword")}
              type="password"
              autoComplete="new-password"
              placeholder="Enter it again"
            />
          </Field>
          {serverError && <Alert>{serverError}</Alert>}
          <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
            Update password <ArrowRight size={17} />
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

function AuthLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <PageFrame>
      <main className="grid min-h-[calc(100vh-74px)] place-items-center px-5 py-14 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-sky-100 text-sky-700">
              <BookOpen size={22} />
            </span>
            <h1 className="mt-6 font-display text-3xl font-extrabold tracking-[-0.04em]">
              {title}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              {description}
            </p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_16px_40px_rgba(15,23,42,0.06)] sm:p-8">
            {children}
          </div>
        </div>
      </main>
    </PageFrame>
  );
}
