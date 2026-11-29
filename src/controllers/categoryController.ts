
import type { Request, Response } from "express";
import type { ResultSetHeader } from "mysql2";
import db from "../db/index.ts";

export const getCategories = async (_req: Request, res: Response) => {
    try {
        const [rows] = await db.execute(
            "SELECT * FROM categories ORDER BY id DESC"
        );

        return res.status(200).json({
            success: true,
            message: "Data kategori berhasil diambil",
            data: rows
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil kategori"
        });
    }
};


export const createCategory = async (req: Request, res: Response) => {
    try {
        const { nama_kategori, deskripsi } = req.body;

        if (typeof nama_kategori !== "string" || !nama_kategori.trim()) {
            return res.status(400).json({
                success: false,
                message: "Nama kategori wajib diisi"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `INSERT INTO categories (nama_kategori, deskripsi)
             VALUES (?, ?)`,
            [nama_kategori.trim(), deskripsi || null]
        );

        return res.status(201).json({
            success: true,
            message: "Kategori berhasil ditambahkan",
            data: { id: result.insertId }
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal menambahkan kategori"
        });
    }
};


export const updateCategory = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const { nama_kategori, deskripsi } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID kategori tidak valid"
            });
        }

        if (typeof nama_kategori !== "string" || !nama_kategori.trim()) {
            return res.status(400).json({
                success: false,
                message: "Nama kategori wajib diisi"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            `UPDATE categories
             SET nama_kategori = ?, deskripsi = ?
             WHERE id = ?`,
            [nama_kategori.trim(), deskripsi || null, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Kategori tidak ditemukan"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Kategori berhasil diperbarui"
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal memperbarui kategori"
        });
    }
};


export const deleteCategory = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID kategori tidak valid"
            });
        }

        const [result] = await db.execute<ResultSetHeader>(
            "DELETE FROM categories WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Kategori tidak ditemukan"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Kategori berhasil dihapus"
        });

    } catch (error: any) {
        if (error.code === "ER_ROW_IS_REFERENCED_2") {
            return res.status(409).json({
                success: false,
                message: "Kategori masih digunakan oleh menu"
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Gagal menghapus kategori"
        });
    }
};
