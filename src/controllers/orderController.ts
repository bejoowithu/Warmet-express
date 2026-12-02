
import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth.ts";
import db from "../db/index.ts";

// MEMBER CHECKOUT
export const createOrder = async (
    req: AuthRequest,
    res: Response
) => {
    const userId = req.user?.id;
    const { items, metode_pembayaran } = req.body;

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: "Pengguna belum login"
        });
    }

    if (
        !Array.isArray(items) ||
        items.length === 0 ||
        !["Transfer Bank", "Cash"].includes(metode_pembayaran)
    ) {
        return res.status(400).json({
            success: false,
            message: "Data pesanan atau metode pembayaran tidak valid"
        });
    }

    // Gabungkan menu yang ID-nya sama
    const requestedItems = new Map<number, number>();

    for (const item of items) {
        const menuId = Number(item.menu_id);
        const jumlah = Number(item.jumlah);

        if (
            !Number.isInteger(menuId) ||
            menuId <= 0 ||
            !Number.isInteger(jumlah) ||
            jumlah <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "ID menu atau jumlah pesanan tidak valid"
            });
        }

        requestedItems.set(
            menuId,
            (requestedItems.get(menuId) ?? 0) + jumlah
        );
    }

    let connection: any = null;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const detailPesanan: any[] = [];
        let totalHarga = 0;

        // Ambil harga dan stok langsung dari database
        for (const [menuId, jumlah] of requestedItems) {
            const [rows]: any = await connection.execute(
                `SELECT id, nama_menu, harga, stok
                 FROM menus
                 WHERE id = ?
                 FOR UPDATE`,
                [menuId]
            );

            if (!rows || rows.length === 0) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(404).json({
                    success: false,
                    message: `Menu dengan ID ${menuId} tidak ditemukan`
                });
            }

            const menu = rows[0];
            const stock = Number(menu.stok);

            if (!Number.isFinite(stock) || stock < jumlah) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: `Stok ${menu.nama_menu} tidak mencukupi`
                });
            }

            const harga = Number(menu.harga);

            if (!Number.isFinite(harga) || harga < 0) {
                throw new Error(
                    `Harga menu ${menu.nama_menu} tidak valid`
                );
            }

            const subtotal = Number(
                (harga * jumlah).toFixed(2)
            );

            totalHarga = Number(
                (totalHarga + subtotal).toFixed(2)
            );

            detailPesanan.push({
                menu_id: menuId,
                nama_menu: menu.nama_menu,
                jumlah,
                harga,
                subtotal
            });
        }

        // Tentukan status pembayaran
        const statusPembayaran =
            metode_pembayaran === "Transfer Bank"
                ? "Lunas"
                : "Belum Dibayar";

        // Simpan pesanan
        const [orderResult]: any = await connection.execute(
            `INSERT INTO orders
            (
                user_id,
                total_harga,
                metode_pembayaran,
                status_pembayaran,
                status
            )
            VALUES (?, ?, ?, ?, 'Pending')`,
            [
                userId,
                totalHarga,
                metode_pembayaran,
                statusPembayaran
            ]
        );

        const orderId = orderResult.insertId;

        if (!orderId) {
            throw new Error(
                "Pesanan gagal mendapatkan ID transaksi"
            );
        }

        // Simpan detail dan kurangi stok
        for (const item of detailPesanan) {
            await connection.execute(
                `INSERT INTO order_items
                (
                    order_id,
                    menu_id,
                    nama_menu,
                    jumlah,
                    harga,
                    subtotal
                )
                VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    orderId,
                    item.menu_id,
                    item.nama_menu,
                    item.jumlah,
                    item.harga,
                    item.subtotal
                ]
            );

            const [stockResult]: any =
                await connection.execute(
                    `UPDATE menus
                     SET stok = stok - ?
                     WHERE id = ? AND stok >= ?`,
                    [
                        item.jumlah,
                        item.menu_id,
                        item.jumlah
                    ]
                );

            if (stockResult.affectedRows !== 1) {
                throw new Error(
                    `Stok ${item.nama_menu} berubah. Silakan coba lagi.`
                );
            }
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Pesanan berhasil dibuat",
            data: {
                order_id: orderId,
                total_harga: totalHarga,
                metode_pembayaran,
                status_pembayaran: statusPembayaran,
                status: "Pending"
            }
        });

    } catch (error: any) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Rollback checkout gagal:",
                    rollbackError
                );
            }
        }

        console.error("ERROR CHECKOUT WARMET:", error);

        return res.status(500).json({
            success: false,
            message:
                error?.sqlMessage ||
                error?.message ||
                "Gagal membuat pesanan"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// MENGAMBIL DATA PESANAN
const fetchOrders = async (
    userId?: number,
    admin: boolean = false
) => {
    let query: string;
    let params: any[] = [];

    if (admin) {
        query = `
            SELECT
                orders.*,
                users.nama AS nama_member,
                users.email AS email_member
            FROM orders
            INNER JOIN users
                ON orders.user_id = users.id
            ORDER BY orders.id DESC
        `;
    } else {
        query = `
            SELECT *
            FROM orders
            WHERE user_id = ?
            ORDER BY id DESC
        `;

        params = [userId];
    }

    const [orders]: any = await db.execute(
        query,
        params
    );

    if (!orders || orders.length === 0) {
        return [];
    }

    const orderIds = orders.map(
        (order: any) => order.id
    );

    const placeholders = orderIds
        .map(() => "?")
        .join(",");

    const [details]: any = await db.execute(
        `SELECT
            id,
            order_id,
            menu_id,
            nama_menu,
            jumlah,
            harga,
            subtotal
         FROM order_items
         WHERE order_id IN (${placeholders})
         ORDER BY id ASC`,
        orderIds
    );

    return orders.map((order: any) => ({
        ...order,
        items: details.filter(
            (item: any) =>
                String(item.order_id) === String(order.id)
        )
    }));
};


// RIWAYAT PEMBELIAN MEMBER
export const getMyOrders = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Pengguna belum login"
            });
        }

        const data = await fetchOrders(userId);

        return res.status(200).json({
            success: true,
            message: "Riwayat pembelian berhasil diambil",
            data
        });

    } catch (error) {
        console.error("ERROR RIWAYAT MEMBER:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil riwayat pembelian"
        });
    }
};


// SEMUA PESANAN ADMIN
export const getAllOrders = async (
    _req: AuthRequest,
    res: Response
) => {
    try {
        const data = await fetchOrders(
            undefined,
            true
        );

        return res.status(200).json({
            success: true,
            message: "Data pesanan berhasil diambil",
            data
        });

    } catch (error) {
        console.error("ERROR DAFTAR PESANAN ADMIN:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil data pesanan"
        });
    }
};


// PENDAPATAN ADMIN
export const getRevenue = async (
    _req: AuthRequest,
    res: Response
) => {
    try {
        const [rows]: any = await db.execute(`
            SELECT
                COALESCE(
                    SUM(total_harga),
                    0
                ) AS total_pendapatan,
                COUNT(*) AS jumlah_transaksi
            FROM orders
            WHERE status_pembayaran = 'Lunas'
              AND status <> 'Dibatalkan'
        `);

        return res.status(200).json({
            success: true,
            message: "Pendapatan berhasil diambil",
            data: rows[0]
        });

    } catch (error) {
        console.error("ERROR PENDAPATAN ADMIN:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil pendapatan"
        });
    }
};


// ADMIN KONFIRMASI PEMBAYARAN CASH
export const confirmPayment = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID pesanan tidak valid"
            });
        }

        const [result]: any = await db.execute(
            `UPDATE orders
             SET status_pembayaran = 'Lunas'
             WHERE id = ?
               AND metode_pembayaran = 'Cash'
               AND status_pembayaran = 'Belum Dibayar'
               AND status <> 'Dibatalkan'`,
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message:
                    "Pesanan tidak ditemukan atau pembayaran sudah dikonfirmasi"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Pembayaran Cash berhasil dikonfirmasi"
        });

    } catch (error) {
        console.error(
            "ERROR KONFIRMASI PEMBAYARAN:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Gagal mengonfirmasi pembayaran"
        });
    }
};
