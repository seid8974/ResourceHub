import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  Check,
  FileArchive,
  FileImage,
  FileText,
  Link2,
  UploadCloud,
  X,
} from "lucide-react";
import { useForm, type UseFormRegister } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  createLinkResource,
  getCategories,
  uploadFileResource,
  ApiError,
} from "@/lib/api";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { PageFrame, RequireAuth } from "@/components/layout";

function splitTags(value?: string): string[] {
  return value
    ?.split(",")
    .map((tag) => tag.trim())
    .filter(Boolean) ?? [];
}

const tagsSchema = z.string().optional().superRefine((value, context) => {
  const tags = splitTags(value);
  if (tags.length > 10) {
    context.addIssue({ code: "custom", message: "Use no more than 10 tags." });
  }
  if (tags.some((tag) => tag.length > 30)) {
    context.addIssue({ code: "custom", message: "Each tag must be 30 characters or fewer." });
  }
  if (new Set(tags.map((tag) => tag.toLowerCase())).size !== tags.length) {
    context.addIssue({ code: "custom", message: "Tags must be unique." });
  }
});

const linkSchema = z.object({
  title: z.string().min(3, "Give your resource a clear title."),
  description: z
    .string()
    .min(10, "Add a little context so others know what to expect."),
  categoryId: z.string().min(1, "Choose a category."),
  url: z.string().url("Enter a complete URL, including https://."),
  tags: tagsSchema,
});
const fileSchema = z.object({
  title: z.string().min(3, "Give your resource a clear title."),
  description: z
    .string()
    .min(10, "Add a little context so others know what to expect."),
  categoryId: z.string().min(1, "Choose a category."),
  tags: tagsSchema,
});
type LinkValues = z.infer<typeof linkSchema>;
type FileValues = z.infer<typeof fileSchema>;
type CommonForm = {
  register: (name: string) => ReturnType<UseFormRegister<LinkValues>>;
  formState: { errors: Partial<Record<string, { message?: string }>> };
};
const acceptedTypes = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/zip",
];
const acceptedLabel = "PDF, PNG, JPEG, WEBP, GIF, or ZIP up to 25 MB";

export function SubmitPage() {
  const [mode, setMode] = useState<"link" | "file">("link");
  return (
    <PageFrame>
      <RequireAuth>
        <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="max-w-2xl">
            <div className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-sky-600">
              Share with the community
            </div>
            <h1 className="font-display text-4xl font-extrabold tracking-[-0.05em] sm:text-5xl">
              Add something useful.
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-500">
              Share a trusted link or a file that could make someone else’s work
              a little easier.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-2 rounded-2xl border border-slate-200 bg-white p-1.5 sm:w-fit">
            <button
              onClick={() => setMode("link")}
              className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition ${mode === "link" ? "bg-slate-950 text-white" : "text-slate-500 hover:text-slate-950"}`}
            >
              <Link2 size={16} /> Share a link
            </button>
            <button
              onClick={() => setMode("file")}
              className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition ${mode === "file" ? "bg-slate-950 text-white" : "text-slate-500 hover:text-slate-950"}`}
            >
              <UploadCloud size={16} /> Upload a file
            </button>
          </div>
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_12px_35px_rgba(15,23,42,0.04)] sm:p-8">
            {mode === "link" ? <LinkForm /> : <FileForm />}
          </div>
        </main>
      </RequireAuth>
    </PageFrame>
  );
}

function LinkForm() {
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const form = useForm<LinkValues>({
    resolver: zodResolver(linkSchema),
    defaultValues: {
      title: "",
      description: "",
      categoryId: "",
      url: "",
      tags: "",
    },
  });
  const mutation = useMutation({
    mutationFn: (values: LinkValues) =>
      createLinkResource({
        title: values.title,
        description: values.description,
        categoryId: values.categoryId,
        type: "LINK",
        externalUrl: values.url,
        tags: splitTags(values.tags),
      }),
    onSuccess: () => {
      setSuccess(true);
      form.reset();
    },
    onError: (value) =>
      setError(
        value instanceof ApiError
          ? value.message
          : "Your link could not be submitted. Please try again.",
      ),
  });
  if (success) return <SuccessSubmission onReset={() => setSuccess(false)} />;
  return (
    <form
      onSubmit={form.handleSubmit((values) => {
        setError("");
        mutation.mutate(values);
      })}
      className="grid gap-5"
    >
      <SubmissionFields
        form={form as unknown as CommonForm}
        categories={categories.data ?? []}
      />
      <Field
        label="Link URL"
        hint="Use the full address, including https://."
        error={form.formState.errors.url?.message}
      >
        <Input
          {...form.register("url")}
          type="url"
          placeholder="https://example.com/useful-resource"
        />
      </Field>
      {error && <Alert>{error}</Alert>}
      <SubmitActions loading={mutation.isPending} label="Submit for review" />
    </form>
  );
}

function FileForm() {
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const form = useForm<FileValues>({
    resolver: zodResolver(fileSchema),
    defaultValues: { title: "", description: "", categoryId: "", tags: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: FileValues) => {
      if (!file) throw new Error("Choose a file to upload.");
      return uploadFileResource({ ...values, tags: splitTags(values.tags), file });
    },
    onSuccess: () => {
      setSuccess(true);
      form.reset();
      setFile(null);
    },
    onError: (value) =>
      setError(
        value instanceof ApiError || value instanceof Error
          ? value.message
          : "Your file could not be submitted. Please try again.",
      ),
  });
  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    setFileError("");
    if (!next) {
      setFile(null);
      return;
    }
    if (!acceptedTypes.includes(next.type)) {
      setFileError("That file type is not supported.");
      setFile(null);
      return;
    }
    if (next.size > 25 * 1024 * 1024) {
      setFileError("Files must be 25 MB or smaller.");
      setFile(null);
      return;
    }
    setFile(next);
  };
  if (success) return <SuccessSubmission onReset={() => setSuccess(false)} />;
  return (
    <form
      onSubmit={form.handleSubmit((values) => {
        if (!file) {
          setFileError("Choose a file before submitting.");
          return;
        }
        setError("");
        mutation.mutate(values);
      })}
      className="grid gap-5"
    >
      <SubmissionFields
        form={form as unknown as CommonForm}
        categories={categories.data ?? []}
      />
      <Field label="File" hint={acceptedLabel} error={fileError}>
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.zip"
          onChange={selectFile}
        />
        {file ? (
          <div className="flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-sky-600">
              <FileIcon type={file.type} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-slate-800">
                {file.name}
              </span>
              <span className="text-xs text-slate-500">
                {(file.size / (1024 * 1024)).toFixed(1)} MB
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white hover:text-slate-700"
              aria-label="Remove file"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center transition hover:border-sky-400 hover:bg-sky-50"
          >
            <UploadCloud size={24} className="text-sky-600" />
            <span className="mt-3 text-sm font-bold text-slate-700">
              Choose a file
            </span>
            <span className="mt-1 text-xs text-slate-400">{acceptedLabel}</span>
          </button>
        )}
      </Field>
      {error && <Alert>{error}</Alert>}
      <SubmitActions loading={mutation.isPending} label="Upload for review" />
    </form>
  );
}

function SubmissionFields({
  form,
  categories,
}: {
  form: CommonForm;
  categories: Array<{ id: string; name: string }>;
}) {
  return (
    <>
      <Field label="Title" error={form.formState.errors.title?.message}>
        <Input
          {...form.register("title")}
          placeholder="Give it a useful name"
        />
      </Field>
      <Field
        label="Description"
        hint="What is it, and why is it useful?"
        error={form.formState.errors.description?.message}
      >
        <Textarea
          {...form.register("description")}
          placeholder="Add a short explanation for the next person."
        />
      </Field>
      <Field label="Category" error={form.formState.errors.categoryId?.message}>
        <Select {...form.register("categoryId")}>
          <option value="">Choose a category</option>
          {categories.map((category) => (
            <option value={category.id} key={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Tags" hint="Optional. Separate tags with commas.">
        <Input
          {...form.register("tags")}
          placeholder="planning, guide, reference"
        />
      </Field>
    </>
  );
}
function SubmitActions({
  loading,
  label,
}: {
  loading: boolean;
  label: string;
}) {
  return (
    <div className="flex items-center justify-end border-t border-slate-100 pt-5">
      <Button type="submit" size="lg" loading={loading}>
        {label}
      </Button>
    </div>
  );
}
function SuccessSubmission({ onReset }: { onReset: () => void }) {
  return (
    <div className="grid justify-items-center py-10 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
        <Check size={25} />
      </span>
      <h2 className="mt-5 font-display text-2xl font-extrabold">
        Sent for review
      </h2>
      <p className="mt-3 max-w-sm text-sm leading-6 text-slate-500">
        Thanks for sharing. A moderator will review your submission before it
        appears in the library.
      </p>
      <Button variant="secondary" className="mt-7" onClick={onReset}>
        Share another resource
      </Button>
    </div>
  );
}
function FileIcon({ type }: { type: string }) {
  return type.includes("image") ? (
    <FileImage size={19} />
  ) : type.includes("zip") ? (
    <FileArchive size={19} />
  ) : (
    <FileText size={19} />
  );
}
