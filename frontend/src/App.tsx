import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PageFrame } from "@/components/layout";
import { Button } from "@/components/ui";
import { Link } from "react-router-dom";

const LandingPage = lazy(() =>
  import("@/pages/LandingPage").then((page) => ({ default: page.LandingPage })),
);
const BrowsePage = lazy(() =>
  import("@/pages/BrowsePage").then((page) => ({ default: page.BrowsePage })),
);
const ResourceDetailPage = lazy(() =>
  import("@/pages/ResourceDetailPage").then((page) => ({
    default: page.ResourceDetailPage,
  })),
);
const SignInPage = lazy(() =>
  import("@/pages/AuthPages").then((page) => ({ default: page.SignInPage })),
);
const SignUpPage = lazy(() =>
  import("@/pages/AuthPages").then((page) => ({ default: page.SignUpPage })),
);
const ForgotPasswordPage = lazy(() =>
  import("@/pages/AuthPages").then((page) => ({
    default: page.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import("@/pages/AuthPages").then((page) => ({
    default: page.ResetPasswordPage,
  })),
);
const SubmitPage = lazy(() =>
  import("@/pages/SubmitPage").then((page) => ({ default: page.SubmitPage })),
);
const MemberPage = lazy(() =>
  import("@/pages/MemberPage").then((page) => ({ default: page.MemberPage })),
);
const ModerationPage = lazy(() =>
  import("@/pages/ModerationPage").then((page) => ({
    default: page.ModerationPage,
  })),
);
const AdminPage = lazy(() =>
  import("@/pages/AdminPage").then((page) => ({ default: page.AdminPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

function NotFoundPage() {
  return (
    <PageFrame>
      <main className="grid min-h-[60vh] place-items-center px-5 text-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-600">
            404
          </p>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight">
            That page wandered off.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">
            The page you are looking for is not in this library.
          </p>
          <Link to="/" className="mt-6 inline-flex">
            <Button>Back home</Button>
          </Link>
        </div>
      </main>
    </PageFrame>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense
          fallback={
            <PageFrame>
              <main
                className="grid min-h-[50vh] place-items-center px-5"
                role="status"
              >
                Loading ResourceHub…
              </main>
            </PageFrame>
          }
        >
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/resources/:id" element={<ResourceDetailPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/sign-up" element={<SignUpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/submit" element={<SubmitPage />} />
            <Route path="/member" element={<MemberPage />} />
            <Route path="/moderation" element={<ModerationPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
