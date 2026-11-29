
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
    user?: {
        id: number;
        email: string;
        role: "Admin" | "Member";
    };
}

export const authenticate = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const header = req.headers.authorization;

        if (!header || !header.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Token tidak ditemukan"
            });
        }

        const token = header.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET!
        ) as AuthRequest["user"];

        if (!decoded || !decoded.id || !decoded.role) {
            return res.status(401).json({
                success: false,
                message: "Token tidak valid"
            });
        }

        req.user = decoded;
        next();

    } catch {
        return res.status(401).json({
            success: false,
            message: "Token tidak valid atau sudah kedaluwarsa"
        });
    }
};

export const adminOnly = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    if (req.user?.role !== "Admin") {
        return res.status(403).json({
            success: false,
            message: "Akses hanya untuk Admin"
        });
    }

    next();
};
