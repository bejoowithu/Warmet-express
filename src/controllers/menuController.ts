
import type { Request, Response } from "express";
import type { ResultSetHeader } from "mysql2";
import db from "../db/index.ts";
import fs from "fs";
import path from "path";

export const getMenus = async (_req: Request, res: Response) => {
    try {
        const [rows] = await db.execute(`
            SELECT
                menus.*,
                categories.nama_kategori
            FROM menus
            JOIN categories
                ON menus.category_id = categories.id
            ORDER BY menus.id DESC
        `);

        return res.status(200).json({
            success: true,
            message: "Data menu berhasil diambil",
            data: rows
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil data menu"
        });
    }
};


export const getMenuById = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID menu tidak valid"
            });
        }

        const [rows]: any = await db.execute(`
            SELECT
                menus.*,
                categories.nama_kategori
            FROM menus
            JOIN categories
                ON menus.category_id = categories.id
            WHERE menus.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Menu tidak ditemukan"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Detail menu berhasil diambil",
            data: rows[0]
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil detail menu"
        });
    }
};


export const createMenu = async (req: Request, res: Response) => {
    try {
        const { category_id, nama_menu, deskripsi, harga, stok } = req.body;

        if (
            !category_id ||
            !nama_menu ||
            harga === undefined ||
            stok === undefined ||
            !Number.isInteger(Number(category_id)) ||
            !Number.isFinite(Number(harga)) ||
            Number(harga) < 0 ||
            !Number.isInteger(Number(stok)) ||
            Number(stok) < 0 ||
            typeof nama_menu !== "string" ||
            !nama_menu.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Data menu tidak valid"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `INSERT INTO menus
             (category_id, nama_menu, deskripsi, harga, stok, gambar)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                Number(category_id),
                nama_menu.trim(),
                deskripsi || null,
                Number(harga),
                Number(stok),
                req.file ? `uploads/menus/${req.file.filename}` : null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Menu berhasil ditambahkan",
            data: { id: result.insertId }
        });

    } catch (error: any) {
        if (req.file) {
            fs.unlinkSync(req.file.path);
        }

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                success: false,
                message: "Kategori tidak ditemukan"
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal menambahkan menu"
        });
    }
};


export const updateMenu = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const { category_id, nama_menu, deskripsi, harga, stok } = req.body;

        if (
            !Number.isInteger(id) || id <= 0 ||
            !Number.isInteger(Number(category_id)) ||
            typeof nama_menu !== "string" || !nama_menu.trim() ||
            harga === undefined || stok === undefined ||
            !Number.isFinite(Number(harga)) || Number(harga) < 0 ||
            !Number.isInteger(Number(stok)) || Number(stok) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Data menu tidak valid"
            });
        }

        const [oldRows]: any = await db.execute(
            "SELECT gambar FROM menus WHERE id = ?",
            [id]
        );

        if (oldRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Menu tidak ditemukan"
            });
        }

        const oldImage = oldRows[0].gambar;

        const newImage = req.file
            ? `uploads/menus/${req.file.filename}`
            : oldImage;

        const [result] = await db.execute<ResultSetHeader>(
            `UPDATE menus SET
                category_id = ?,
                nama_menu = ?,
                deskripsi = ?,
                harga = ?,
                stok = ?,
                gambar = ?
             WHERE id = ?`,
            [
                Number(category_id),
                nama_menu.trim(),
                deskripsi || null,
                Number(harga),
                Number(stok),
                newImage,
                id
            ]
        );

        if (req.file && oldImage) {
            const oldPath = path.join(process.cwd(), oldImage);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Menu berhasil diperbarui"
        });

    } catch (error: any) {
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                success: false,
                message: "Kategori tidak ditemukan"
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal memperbarui menu"
        });
    }
};


export const deleteMenu = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID menu tidak valid"
            });
        }

        const [rows]: any = await db.execute(
            "SELECT gambar FROM menus WHERE id = ?",
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Menu tidak ditemukan"
            });
        }

        await db.execute(
            "DELETE FROM menus WHERE id = ?",
            [id]
        );

        if (rows[0].gambar) {
            const imagePath = path.join(
                process.cwd(),
                rows[0].gambar
            );

            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Menu berhasil dihapus"
        });

    } catch (error: any) {
        if (error.code === "ER_ROW_IS_REFERENCED_2") {
            return res.status(409).json({
                success: false,
                message: "Menu sudah digunakan dalam transaksi"
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal menghapus menu"
        });
    }
};
