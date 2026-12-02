import express from "express";
import type { Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";

import db from "./db/index.ts";
import orderRoutes from "./routes/orderRoutes.ts";
import authRoutes from "./routes/authRoutes.ts";
import categoryRoutes from "./routes/categoryRoutes.ts";
import menuRoutes from "./routes/menuRoutes.ts";

dotenv.config();

const app = express();

// CORS
app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Middleware
app.use(express.json());

// Routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api/orders", orderRoutes);

// Akses gambar yang sudah diupload
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Halaman utama API
app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "WARMET API berjalan",
  });
});

// Routes API
app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/menus", menuRoutes);

// Route tidak ditemukan
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Endpoint tidak ditemukan",
  });
});

// Error handler
app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);

  if (error instanceof Error && error.message.includes("Format gambar")) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "Ukuran gambar maksimal 2 MB",
    });
  }

  return res.status(500).json({
    success: false,
    message: "Terjadi kesalahan pada server",
  });
});

// Jalankan server
const PORT = Number(process.env.PORT) || 9669;

const startServer = async () => {
  try {
    await db.query("SELECT 1");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`WARMET API berjalan di port ${PORT}`);
    });
  } catch (error) {
    console.error("Database gagal terhubung:", error);
    process.exit(1);
  }
};

startServer();
