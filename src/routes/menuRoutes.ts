
import { Router } from "express";
import {
    getMenus,
    getMenuById,
    createMenu,
    updateMenu,
    deleteMenu
} from "../controllers/menuController.ts";

import { authenticate, adminOnly } from "../middleware/auth.ts";
import upload from "../middleware/upload.ts";

const router = Router();

router.get("/", authenticate, getMenus);
router.get("/:id", authenticate, getMenuById);

router.post(
    "/",
    authenticate,
    adminOnly,
    upload.single("gambar"),
    createMenu
);

router.put(
    "/:id",
    authenticate,
    adminOnly,
    upload.single("gambar"),
    updateMenu
);

router.delete("/:id", authenticate, adminOnly, deleteMenu);

export default router;
