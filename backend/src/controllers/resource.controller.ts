import type { RequestHandler } from "express";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { recordFileDownload } from "../services/user.service.js";
import {
  createFileResourceSchema,
  createResourceSchema,
  moderationQueueQuerySchema,
  resourceBrowseQuerySchema,
  resourceIdSchema,
  resourceStatusSchema,
  updateResourceSchema,
} from "../schemas/resource.schema.js";
import {
  browsePublishedResources,
  browsePendingResources,
  changeResourceStatus,
  deleteOwnedResource,
  editOwnedResource,
  getPublishedResource,
  openPublishedFile,
  ResourceServiceError,
  submitFileResource,
  submitResource,
} from "../services/resource.service.js";

function sendResourceError(
  error: unknown,
  res: Parameters<RequestHandler>[1],
  operation: string,
): void {
  if (error instanceof ResourceServiceError) {
    res
      .status(error.statusCode)
      .json({ success: false, message: error.message });
    return;
  }

  console.error(`Resource ${operation} failed`, error);
  res.status(500).json({
    success: false,
    message: `Unable to ${operation} resource. Please try again later.`,
  });
}

function sendValidationError(
  res: Parameters<RequestHandler>[1],
  message: string,
  issues: Array<{ path: PropertyKey[]; message: string }>,
): void {
  res.status(400).json({
    success: false,
    message,
    errors: issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  });
}

// GET all published resources with optional filters
export const browseResources: RequestHandler = async (req, res) => {
  const parsed = resourceBrowseQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, "Invalid resource filters.", parsed.error.issues);
    return;
  }

  try {
    const result = await browsePublishedResources(parsed.data);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendResourceError(error, res, "load");
  }
};

export const browsePendingResourcesController: RequestHandler = async (
  req,
  res,
) => {
  const parsed = moderationQueueQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, "Invalid moderation queue filters.", parsed.error.issues);
    return;
  }

  try {
    const result = await browsePendingResources(parsed.data.limit);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    sendResourceError(error, res, "load pending");
  }
};

// GET a specific published resource by ID
export const getResource: RequestHandler = async (req, res) => {
  const id = resourceIdSchema.safeParse(req.params.id);

  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  try {
    const resource = await getPublishedResource(id.data);
    res.json({ success: true, data: resource });
  } catch (error) {
    sendResourceError(error, res, "load");
  }
};

// POST route for submitting a new resource with authentication and authorization
export const postResource: RequestHandler = async (req, res) => {
  const parsed = createResourceSchema.safeParse(req.body);

  if (!parsed.success) {
    sendValidationError(res, "Invalid resource data.", parsed.error.issues);
    return;
  }

  try {
    const resource = await submitResource(res.locals.auth.user.id, parsed.data);
    res.status(201).json({
      success: true,
      message: "Resource submitted for review.",
      data: resource,
    });
  } catch (error) {
    sendResourceError(error, res, "create");
  }
};

// POST route for submitting a new file resource with authentication and authorization
export const postFileResource: RequestHandler = async (req, res) => {
  const parsed = createFileResourceSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, "Invalid resource data.", parsed.error.issues);
    return;
  }

  if (!req.file) {
    res.status(400).json({
      success: false,
      message: "Choose a file in the `file` field to upload.",
    });
    return;
  }

  try {
    const resource = await submitFileResource(
      res.locals.auth.user.id,
      parsed.data,
      req.file,
    );
    res.status(201).json({
      success: true,
      message: "File submitted for review.",
      data: resource,
    });
  } catch (error) {
    sendResourceError(error, res, "upload");
  }
};

// PATCH route for editing an owned resource
export const patchOwnedResource: RequestHandler = async (req, res) => {
  const id = resourceIdSchema.safeParse(req.params.id);

  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  const parsed = updateResourceSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, "Invalid resource data.", parsed.error.issues);
    return;
  }

  try {
    const resource = await editOwnedResource(
      id.data,
      res.locals.auth.user.id,
      parsed.data,
    );
    res.json({
      success: true,
      message: "Resource updated and submitted for review.",
      data: resource,
    });
  } catch (error) {
    sendResourceError(error, res, "update");
  }
};

// DELETE route for deleting an owned resource
export const deleteOwnedResourceController: RequestHandler = async (
  req,
  res,
) => {
  const id = resourceIdSchema.safeParse(req.params.id);

  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  try {
    await deleteOwnedResource(id.data, res.locals.auth.user.id);
    res.json({ success: true, message: "Resource deleted." });
  } catch (error) {
    sendResourceError(error, res, "delete");
  }
};

// PATCH route for changing the status of a resource (requires specific permission)
export const patchResourceStatus: RequestHandler = async (req, res) => {
  const id = resourceIdSchema.safeParse(req.params.id);

  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  const parsed = resourceStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, "Invalid resource status.", parsed.error.issues);
    return;
  }

  try {
    const resource = await changeResourceStatus(
      id.data,
      res.locals.auth.user.id,
      parsed.data,
    );
    res.json({ success: true, data: resource });
  } catch (error) {
    sendResourceError(error, res, "change status for");
  }
};

// GET route for downloading a published resource file (requires authentication and authorization)
export const downloadResourceFile: RequestHandler = async (req, res) => {
  const id = resourceIdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ success: false, message: "Invalid resource ID." });
    return;
  }

  try {
    const file = await openPublishedFile(id.data);
    const asciiName = file.fileName
      .replace(/[^\x20-\x7e]/g, "_")
      .replace(/["\\]/g, "_");

    res.status(200);
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    if (file.sizeBytes !== null) {
      res.setHeader("Content-Length", file.sizeBytes.toString());
    }

    await pipeline(
      Readable.from(file.body as unknown as AsyncIterable<Uint8Array>),
      res,
    );
    try {
      await recordFileDownload(res.locals.auth.user.id, id.data);
    } catch (trackingError) {
      // A completed transfer stays successful even if recording its history fails.
      console.error(
        "Could not record completed resource download",
        trackingError,
      );
    }
  } catch (error) {
    if (res.headersSent) {
      console.error("Resource file stream failed", error);
      res.destroy(error instanceof Error ? error : undefined);
      return;
    }
    sendResourceError(error, res, "download");
  }
};
