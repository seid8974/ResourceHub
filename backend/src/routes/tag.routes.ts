import { Router } from "express";
import { prisma } from "../config/prisma.js";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const tags = await prisma.tag.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
    res.json({ success: true, data: tags });
  } catch (error) {
    console.error("Tag listing failed", error);
    res.status(500).json({ success: false, message: "Unable to load tags." });
  }
});

export default router;
