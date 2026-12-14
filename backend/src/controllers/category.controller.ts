import type { RequestHandler } from "express";
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from "../schemas/category.schema.js";
import {
  CategoryServiceError,
  createCategory,
  deactivateCategory,
  listActiveCategories,
  listAdminCategories,
  updateCategory,
} from "../services/category.service.js";

function sendCategoryError(
  error: unknown,
  res: Parameters<RequestHandler>[1],
  operation: string,
): void {
  if (error instanceof CategoryServiceError) {
    res
      .status(error.statusCode)
      .json({ success: false, message: error.message });
    return;
  }

  console.error(`Category ${operation} failed`, error);
  res.status(500).json({
    success: false,
    message: `Unable to ${operation} category. Please try again later.`,
  });
}

// GET route for fetching all active categories
export const getCategories: RequestHandler = async (_req, res) => {
  try {
    const categories = await listActiveCategories();
    res.json({ success: true, data: categories });
  } catch (error) {
    sendCategoryError(error, res, "load");
  }
};

export const getAdminCategories: RequestHandler = async (_req, res) => {
  try {
    const categories = await listAdminCategories();
    res.json({ success: true, data: categories });
  } catch (error) {
    sendCategoryError(error, res, "load");
  }
};

// GET route for fetching a specific category by ID
export const postCategory: RequestHandler = async (req, res) => {
  const parsed = createCategorySchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid category data.",
      errors: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const category = await createCategory(parsed.data, res.locals.auth.user.id);
    res.status(201).json({ success: true, data: category });
  } catch (error) {
    sendCategoryError(error, res, "create");
  }
};

// GET route for fetching a specific category by ID
export const patchCategory: RequestHandler = async (req, res) => {
  const id = categoryIdSchema.safeParse(req.params.id);
  
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid category ID." });
    return;
  }

  const parsed = updateCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid category data.",
      errors: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const category = await updateCategory(
      id.data,
      parsed.data,
      res.locals.auth.user.id,
    );
    res.json({ success: true, data: category });
  } catch (error) {
    sendCategoryError(error, res, "update");
  }
};

// GET route for fetching a specific category by ID
export const deleteCategory: RequestHandler = async (req, res) => {
  const id = categoryIdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid category ID." });
    return;
  }

  try {
    const category = await deactivateCategory(id.data, res.locals.auth.user.id);
    res.json({
      success: true,
      message: "Category deactivated.",
      data: category,
    });
  } catch (error) {
    sendCategoryError(error, res, "deactivate");
  }
};
