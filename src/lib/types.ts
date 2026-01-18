import type { Request } from "express";

export interface AuthRequest extends Request {
    userId?: number,
    role?: "creator" | "contestee"
};

export interface leaderboardUser {
    userId: number;
    name: string;
    totalPoints: number;
    rank: number;
}