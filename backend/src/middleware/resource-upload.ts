import path from "node:path";
import multer, { MulterError } from "multer";
import type { RequestHandler } from "express";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const allowedExtensions: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".zip": "application/zip",
};

class UploadValidationError extends Error {}

const parseMultipart = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 4,
    parts: 5,
    fieldSize: 12 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions[extension] !== file.mimetype) {
      callback(
        new UploadValidationError(
          "Supported uploads are PDF, PNG, JPEG, WEBP, GIF, or ZIP files with a matching file type.",
        ),
      );
      return;
    }
    callback(null, true);
  },
});

// This middleware function handles file uploads for resource submissions. 
export const uploadResourceFile: RequestHandler = (req, res, next) => {
  parseMultipart.single("file")(req, res, (error: unknown) => {
    if (!error) {
      if (typeof req.body.tags === "string") {
        try {
          req.body.tags = JSON.parse(req.body.tags) as unknown;
        } catch {
          res.status(400).json({
            success: false,
            message: "Tags must be sent as a JSON array.",
          });
          return;
        }
      }
      next();
      return;
    }

    if (error instanceof MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? "The file exceeds the 25 MB upload limit."
          : "Invalid multipart upload. Include one file in the `file` field and the required resource fields.",
      });
      return;
    }

    if (error instanceof UploadValidationError) {
      res.status(400).json({ success: false, message: error.message });
      return;
    }

    next(error);
  });
};
