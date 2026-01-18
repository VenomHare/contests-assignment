import type { NextFunction, Response } from "express";
import type { AuthRequest } from "../lib/types";
import { sendErrorResponse } from "../lib/responses";

export const creatorOnly = (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.role || req.role !== "creator"){
        sendErrorResponse(res, "FORBIDDEN", 403);
        return;
    }
    next();
}
