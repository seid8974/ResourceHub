import {
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  Check,
  FileText,
  FolderOpen,
  Link2,
  MessageCircle,
  MousePointer2,
  Search,
  Share2,
  Sparkles,
  UsersRound,
} from "lucide-react";

import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getCategories, getResources } from "@/lib/api";
import { Button, EmptyState, Spinner } from "@/components/ui";
import { PageFrame, SectionHeading } from "@/components/layout";
import { ResourceCard } from "@/components/resource-card";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";

const categoryAccents = [
  { icon: FileText, bg: "bg-sky-100", color: "text-sky-700" },
  { icon: Link2, bg: "bg-amber-100", color: "text-amber-700" },
  { icon: FolderOpen, bg: "bg-emerald-100", color: "text-emerald-700" },
  { icon: BookMarked, bg: "bg-rose-100", color: "text-rose-700" },
];

export function LandingPage() {
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
    retry: 1,
  });
  const latest = useQuery({
    queryKey: ["resources", { sort: "latest", limit: 6 }],
    queryFn: () => getResources({ sort: "latest", limit: 6 }),
    retry: 1,
  });

  return (
    <PageFrame>
      <main>
        <section className="relative overflow-hidden border-b border-slate-200/70 bg-[#f8fafc]">
          <div className="pointer-events-none absolute -left-32 top-16 h-72 w-72 rounded-full bg-sky-200/35 blur-3xl" />
          <div className="pointer-events-none absolute -right-28 bottom-0 h-96 w-96 rounded-full bg-amber-100/60 blur-3xl" />
          <div className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:gap-10 lg:pb-28 lg:pt-24">
            <div className="relative z-10">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-sky-700 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> One
                community, useful knowledge
              </div>
              <h1 className="max-w-xl font-display text-[3.4rem] font-extrabold leading-[0.96] tracking-[-0.065em] text-slate-950 sm:text-6xl lg:text-[5.2rem]">
                Find the good stuff.
                <span className="block text-sky-600">Share what works.</span>
              </h1>
              <p className="mt-7 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
                ResourceHub gives your community one calm, trusted place to
                discover the files and links worth passing on.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/browse">
                  <Button size="lg">
                    Explore resources <ArrowRight size={17} />
                  </Button>
                </Link>
                <Link to="/submit">
                  <Button variant="secondary" size="lg">
                    Share a resource <Share2 size={16} />
                  </Button>
                </Link>
              </div>
              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-2">
                  <Check size={15} className="text-emerald-600" /> Community
                  reviewed
                </span>
                <span className="flex items-center gap-2">
                  <Check size={15} className="text-emerald-600" /> Easy to
                  revisit
                </span>
              </div>
            </div>
            <HeroIllustration />
          </div>
        </section>

        <section
          className="border-b border-slate-100 bg-white py-16 sm:py-20"
          id="categories"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <SectionHeading
              eyebrow="Start somewhere useful"
              title="Explore by category"
              description="A shared library is easier to use when everything has a natural place."
              action={
                <Link
                  to="/browse"
                  className="hidden items-center gap-2 text-sm font-bold text-sky-600 hover:text-sky-700 sm:flex"
                >
                  View all resources <ArrowRight size={16} />
                </Link>
              }
            />
            {categories.isError ? (
              <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
                Categories are not available right now. You can still browse the
                library.
              </div>
            ) : categories.isLoading ? (
              <div className="mt-8 flex justify-center py-10">
                <Spinner />
              </div>
            ) : categories.data?.length ? (
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {categories.data.slice(0, 8).map((category, index) => {
                  const accent =
                    categoryAccents[index % categoryAccents.length];
                  return (
                    <Link
                      key={category.id}
                      to={`/browse?categoryId=${encodeURIComponent(category.id)}`}
                      className="group rounded-2xl border border-slate-200 bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]"
                    >
                      <span
                        className={cn(
                          "grid h-11 w-11 place-items-center rounded-2xl",
                          accent.bg,
                          accent.color,
                        )}
                      >
                        <CategoryIcon name={category.name} size={21} />
                      </span>
                      <h3 className="mt-5 font-display text-lg font-bold tracking-tight text-slate-950 group-hover:text-sky-700">
                        {category.name}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                        {category.description ||
                          "Browse shared resources from this collection."}
                      </p>
                      <span className="mt-5 flex items-center gap-1 text-xs font-bold text-slate-400">
                        {typeof category.resourceCount === "number"
                          ? `${category.resourceCount} resources`
                          : "Explore collection"}{" "}
                        <ArrowRight
                          size={13}
                          className="transition group-hover:translate-x-1"
                        />
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="mt-8">
                <EmptyState
                  title="Categories will appear here"
                  description="Once your community categories are available, they will be ready to explore from this page."
                />
              </div>
            )}
            {categories.data?.length ? (
              <div className="mt-8 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                  Quick filters
                </span>
                {categories.data.slice(0, 6).map((category) => (
                  <Link
                    key={category.id}
                    to={`/browse?categoryId=${encodeURIComponent(category.id)}`}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-sky-300 hover:text-sky-700"
                  >
                    <CategoryIcon
                      name={category.name}
                      size={14}
                      className="text-sky-600"
                    />
                    {category.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section className="bg-[#f8fafc] py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <SectionHeading
              eyebrow="Fresh from the community"
              title="Recently shared"
              description="The latest published resources, ready for a closer look."
              action={
                <Link
                  to="/browse?sort=latest"
                  className="hidden items-center gap-2 text-sm font-bold text-sky-600 hover:text-sky-700 sm:flex"
                >
                  See all resources <ArrowRight size={16} />
                </Link>
              }
            />
            {latest.isError ? (
              <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                The latest resources could not be loaded. Try the library
                directly in a moment.
              </div>
            ) : latest.isLoading ? (
              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-64 animate-pulse rounded-2xl bg-slate-200/70"
                  />
                ))}
              </div>
            ) : latest.data?.items.length ? (
              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {latest.data.items.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
            ) : (
              <div className="mt-8">
                <EmptyState
                  title="Your library is ready for its first share"
                  description="Published resources from your community will show up here."
                  action={
                    <Link to="/submit">
                      <Button>Share a resource</Button>
                    </Link>
                  }
                />
              </div>
            )}
          </div>
        </section>

        <HowItWorks />
        <section className="bg-slate-950 py-16 text-white sm:py-20">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-5 sm:px-8 lg:flex-row lg:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-sky-300">
                <Sparkles size={14} /> Keep the good things moving
              </div>
              <h2 className="max-w-2xl font-display text-3xl font-extrabold tracking-[-0.045em] sm:text-4xl">
                Have something useful? Give it a better home.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
                Add a link or file for your community to discover. Every
                submission gets a thoughtful review before it goes live.
              </p>
            </div>
            <Link to="/submit">
              <Button
                variant="secondary"
                size="lg"
                className="shrink-0 border-white/20 bg-white text-slate-950 hover:bg-sky-50"
              >
                Share a resource <ArrowUpRight size={17} />
              </Button>
            </Link>
          </div>
        </section>
      </main>
    </PageFrame>
  );
}

function HeroIllustration() {
  return (
    <div className="relative mx-auto h-[410px] w-full max-w-[580px] lg:h-[485px]">
      <div className="absolute left-[8%] top-[11%] h-[72%] w-[76%] rotate-[-7deg] rounded-[44%_56%_45%_55%/49%_38%_62%_51%] bg-sky-100" />
      <div className="absolute right-[3%] top-[3%] h-28 w-28 rounded-full border-[18px] border-amber-300/80" />
      <div className="absolute bottom-[4%] left-[1%] h-36 w-36 rounded-full border-[20px] border-emerald-300/80" />
      <div className="absolute left-[16%] top-[15%] w-[67%] rounded-[28px] border border-white/80 bg-white/95 p-5 shadow-[0_28px_60px_rgba(15,23,42,0.12)] backdrop-blur">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-bold text-slate-950">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-950 text-white">
              <BookMarked size={14} />
            </span>{" "}
            ResourceHub
          </span>
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
        </div>
        <div className="mt-7 grid grid-cols-[1.2fr_0.8fr] gap-3">
          <div className="rounded-2xl bg-slate-950 p-4 text-white">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-300">
              Your library
            </p>
            <p className="mt-2 text-xl font-bold">Worth keeping</p>
            <div className="mt-8 flex items-end gap-1">
              <span className="h-8 w-2 rounded-full bg-sky-400" />
              <span className="h-12 w-2 rounded-full bg-amber-300" />
              <span className="h-16 w-2 rounded-full bg-emerald-400" />
              <span className="h-10 w-2 rounded-full bg-rose-300" />
              <span className="h-20 w-2 rounded-full bg-sky-300" />
            </div>
          </div>
          <div className="grid gap-3">
            <div className="rounded-2xl bg-sky-50 p-3">
              <Search size={16} className="text-sky-600" />
              <p className="mt-5 text-[11px] font-bold text-slate-700">
                Find it fast
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3">
              <UsersRound size={16} className="text-amber-600" />
              <p className="mt-5 text-[11px] font-bold text-slate-700">
                Share together
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute bottom-[7%] right-[2%] w-44 rotate-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Check size={16} />
          </span>
          <div>
            <p className="text-[11px] font-bold text-slate-800">Reviewed</p>
            <p className="text-[10px] text-slate-400">Community approved</p>
          </div>
        </div>
      </div>
      <div className="absolute left-[4%] top-[29%] grid h-12 w-12 -rotate-12 place-items-center rounded-2xl bg-rose-400 text-white shadow-lg shadow-rose-400/20">
        <MousePointer2 size={21} />
      </div>
      <div className="absolute bottom-[18%] left-[17%] flex -rotate-6 items-center gap-2 rounded-xl border border-white bg-white px-3 py-2 text-[10px] font-bold text-slate-700 shadow-lg">
        <MessageCircle size={14} className="text-sky-600" /> Helpful resources
      </div>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    {
      icon: Search,
      title: "Discover",
      text: "Search by what you need, filter by type, and browse the collections your community has built.",
    },
    {
      icon: UsersRound,
      title: "Review together",
      text: "Members share context and moderators help keep the library useful, clear, and on-topic.",
    },
    {
      icon: Share2,
      title: "Pass it on",
      text: "Save your favorites, open links, download files, and add something valuable of your own.",
    },
  ];
  return (
    <section className="bg-white py-16 sm:py-24" id="how-it-works">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="A better way to share"
          title="Simple by design"
          description="Everything you need to find and share resources without the noise."
        />
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className="relative rounded-3xl border border-slate-200 bg-[#f8fafc] p-7"
            >
              <span className="absolute right-6 top-6 font-display text-5xl font-extrabold text-slate-200">
                0{index + 1}
              </span>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-sky-600 shadow-sm">
                <step.icon size={21} />
              </span>
              <h3 className="mt-8 font-display text-xl font-bold tracking-tight">
                {step.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {step.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
