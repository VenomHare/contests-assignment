import type { NextFunction, Response } from "express";
import type { AuthRequest } from "../lib/types";
import { sendErrorResponse } from "../lib/responses";
import jwt from "jsonwebtoken";

interface JwtPayload {
    role: "creator"|"contestee",
    userId: number
}

export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        const token = req.headers.authorization?.replace("Bearer ", "");
        if (!token) {
            sendErrorResponse(res, "UNAUTHORIZED", 401);
            return
        }

        const JWT_SECRET = process.env.JWT_SECRET!;
        const data = jwt.verify(token, JWT_SECRET) as JwtPayload;

        req.userId = data.userId;
        req.role = data.role;
        next();
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "UNAUTHORIZED", 401);
    }
}
