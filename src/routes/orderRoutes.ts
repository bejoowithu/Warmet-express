
import { Router } from "express";

import {
    createOrder,
    getMyOrders,
    getAllOrders,
    getRevenue,
    confirmPayment
} from "../controllers/orderController.ts";

import {
    authenticate,
    adminOnly
} from "../middleware/auth.ts";

const router = Router();

// Member checkout
router.post("/", authenticate, createOrder);

// Riwayat milik Member yang sedang login
router.get("/my", authenticate, getMyOrders);

// Daftar semua pesanan khusus Admin
router.get("/admin", authenticate, adminOnly, getAllOrders);

// Pendapatan khusus Admin
router.get(
    "/admin/revenue",
    authenticate,
    adminOnly,
    getRevenue
);

// Admin konfirmasi pembayaran Cash
router.patch(
    "/:id/payment",
    authenticate,
    adminOnly,
    confirmPayment
);

export default router;
