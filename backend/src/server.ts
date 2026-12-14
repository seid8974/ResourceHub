import dotenv from "dotenv";

import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import { createServer } from "http";
import morgan from "morgan";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { auth } from "./lib/auth.js";
import { toNodeHandler } from "better-auth/node";

import { connectDB } from "./config/prisma.js";
import { prisma } from "./config/prisma.js";
import { FRONTEND_ORIGIN, PORT } from "./config/runtime.js";
import { rateLimit } from "./middleware/rate-limit.js";
import categoryRoutes from "./routes/category.routes.js";
import resourceRoutes from "./routes/resource.routes.js";
import userRoutes from "./routes/user.routes.js";
import reportRoutes from "./routes/report.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import tagRoutes from "./routes/tag.routes.js";

dotenv.config();

const app: Application = express();
const server = createServer(app);

// Set TRUST_PROXY to the exact proxy hop count or trusted proxy addresses when deployed behind a proxy.
app.set("trust proxy", process.env.TRUST_PROXY || false);

// morgan is a middleware that logs HTTP requests and errors.
app.use(morgan("dev"));

// cors is a middleware that allows cross-origin requests.
app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  }),
);

// helmet is a middleware that helps secure Express apps by setting various HTTP headers.
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
  }),
);

// cookieParser is a middleware that parses cookies attached to the client request object.
app.use(cookieParser());

// 4. Configure rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  namespace: "api",
  skip: (req) =>
    req.path.startsWith("/api/auth") ||
    req.path.startsWith("/api/inngest") ||
    req.path === "/api/health",
  message: "Too many requests. Please try again later.",
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  namespace: "auth",
  skip: (req) => req.path.includes("/polar/webhooks"),
  message: "Too many authentication attempts. Please try again later.",
});

app.use(apiLimiter);
app.use("/api/auth", authLimiter);

// better-auth is a middleware that provides authentication and authorization for your Express app.
app.all("/api/auth/*splat", toNodeHandler(auth));

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// bodyParser is a middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/categories", categoryRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/me", userRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/tags", tagRoutes);


// Define a simple route for testing
app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    service: "ResourceHub API",
  });
});

// health check route
app.get("/api/health", async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "unavailable", database: "disconnected" });
  }
});

// 404 handler for unknown routes
app.use((req: Request, res: Response) => {
  res.status(404).json({ message: "route not found" });
});

// Global error
app.use(
  (
    err: unknown,
    req: Request,
    res: Response,
    next: (error?: unknown) => void,
  ) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    console.error("Request failed", err);
    const candidate = err as {
      status?: unknown;
      statusCode?: unknown;
      message?: unknown;
      stack?: unknown;
    };
    const status = Number(candidate?.statusCode ?? candidate?.status);
    const statusCode =
      Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;
    const isProduction = process.env.NODE_ENV === "production";

    res
      .status(statusCode)
      .json(
        isProduction
          ? {
              message:
                statusCode >= 500 ? "Internal server error" : "Request failed",
            }
          : {
              message: candidate?.message ?? "Request failed",
              stack: candidate?.stack,
            },
      );
  },
);

// start the server
async function startServer(): Promise<void> {
  await connectDB();
  server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error("Failed to start server:", error);
  process.exitCode = 1;
});
