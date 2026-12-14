import {
  BookOpenText,
  BriefcaseBusiness,
  Code2,
  FileStack,
  FolderOpen,
  GraduationCap,
  HeartPulse,
  Lightbulb,
  Palette,
  UsersRound,
} from "lucide-react";
import type { LucideProps } from "lucide-react";

type CategoryIconProps = LucideProps & { name: string };

export function CategoryIcon({ name, ...props }: CategoryIconProps) {
  const normalized = name.toLowerCase();
  const Icon =
    normalized.includes("design") ||
    normalized.includes("art") ||
    normalized.includes("creative")
      ? Palette
      : normalized.includes("code") ||
          normalized.includes("tech") ||
          normalized.includes("develop")
        ? Code2
        : normalized.includes("learn") ||
            normalized.includes("education") ||
            normalized.includes("course")
          ? GraduationCap
          : normalized.includes("health") || normalized.includes("well")
            ? HeartPulse
            : normalized.includes("work") ||
                normalized.includes("business") ||
                normalized.includes("career")
              ? BriefcaseBusiness
              : normalized.includes("community") ||
                  normalized.includes("people")
                ? UsersRound
                : normalized.includes("guide") ||
                    normalized.includes("book") ||
                    normalized.includes("read")
                  ? BookOpenText
                  : normalized.includes("idea") ||
                      normalized.includes("inspiration")
                    ? Lightbulb
                    : normalized.includes("file") ||
                        normalized.includes("document")
                      ? FileStack
                      : FolderOpen;
  return <Icon {...props} />;
}
