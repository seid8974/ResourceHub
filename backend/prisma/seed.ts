
import { prisma } from "../src/config/prisma";

async function main() {
  // ==========================================
  // 1. INITIAL RESOURCE CATEGORIES
  // ==========================================

  const categories = [
    {
      name: "Computer Science",
      description:
        "Resources related to computer science, programming, algorithms, and computing.",
    },
    {
      name: "Software Engineering",
      description:
        "Resources about software development, software design, testing, and engineering practices.",
    },
    {
      name: "Engineering",
      description:
        "Educational and professional resources for engineering fields.",
    },
    {
      name: "Mathematics and Statistics",
      description:
        "Mathematical concepts, statistics, formulas, and problem-solving materials.",
    },
    {
      name: "Business and Management",
      description:
        "Resources about business, entrepreneurship, management, and leadership.",
    },
    {
      name: "Research and Academic Writing",
      description:
        "Research papers, academic writing guides, journals, and study materials.",
    },
    {
      name: "Career and Professional Development",
      description:
        "Career guidance, professional skills, interview preparation, and certifications.",
    },
    {
      name: "Design and Multimedia",
      description:
        "Resources about graphic design, UI/UX, multimedia, and creative tools.",
    },
    {
      name: "General Learning",
      description:
        "General educational resources and materials across different subjects.",
    },
  ];

  // Create or update categories without duplicates
  for (const category of categories) {
    await prisma.category.upsert({
      where: {
        name: category.name,
      },
      update: {
        description: category.description,
        isActive: true,
      },
      create: {
        ...category,
        isActive: true,
      },
    });
  }

  console.log("Categories seeded successfully!");

  // ==========================================
  // 2. INITIAL RESOURCE TAGS
  // ==========================================

  const tags = [
    "JavaScript",
    "TypeScript",
    "Python",
    "Java",
    "React",
    "Node.js",
    "Database",
    "Programming",
    "Tutorial",
    "Lecture Notes",
    "Research Paper",
    "PDF",
    "Assignment",
    "Project",
    "Exam Preparation",
  ];

  // Create tags without creating duplicates
  for (const tagName of tags) {
    await prisma.tag.upsert({
      where: {
        name: tagName,
      },
      update: {},
      create: {
        name: tagName,
      },
    });
  }

  console.log("Tags seeded successfully!");

  // ==========================================
  // 3. SEEDING SUMMARY
  // ==========================================

  const categoryCount = await prisma.category.count();
  const tagCount = await prisma.tag.count();

  console.log("-----------------------------------");
  console.log("RESOURCEHUB DATABASE SEED COMPLETE");
  console.log("-----------------------------------");
  console.log(`Categories: ${categoryCount}`);
  console.log(`Tags: ${tagCount}`);
  console.log("Platform: Single Community");
  console.log("Roles: USER, MODERATOR, ADMIN");
  console.log("-----------------------------------");
}

main()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
