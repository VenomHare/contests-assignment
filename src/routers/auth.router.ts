import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from 'jsonwebtoken'
import { sendErrorResponse, sendSuccessResponse } from "../lib/responses";
import { LoginBodyRequest, SignupBodyRequest } from "../zod.schemas";
import { db } from "../db/db";
import { usersTable } from "../db/schema";
import { eq } from "drizzle-orm";

const authRouter = Router()

authRouter.post("/signup", async (req, res) => {
    try {
        const { data, success } = SignupBodyRequest.safeParse(req.body);
        if (!success) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        //check if exists
        const [existData] = await db.select({ email: usersTable.email }).from(usersTable).where(eq(usersTable.email, data.email));
        if (existData && existData.email) {
            sendErrorResponse(res, "EMAIL_ALREADY_EXISTS", 400);
            return
        }

        const encryptedPassword = bcrypt.hashSync(data.password, 10);

        const [createData] = await db.insert(usersTable).values({
            name: data.name,
            email: data.email,
            role: data.role ?? "contestee",
            password: encryptedPassword
        }).returning({ id: usersTable.id });

        sendSuccessResponse(res, {
            "id": createData?.id,
            "name": data.name,
            "email": data.email,
            "role": data.role ?? "contestee"
        }, 201);
        return
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG")
    }
})

authRouter.post("/login", async (req, res) => {
    try {
        const { data, success } = LoginBodyRequest.safeParse(req.body);
        if (!success) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        //check if exists
        const [existData] = await db.select({
            id: usersTable.id,
            password: usersTable.password,
            role: usersTable.role
        }).from(usersTable).where(eq(usersTable.email, data.email));
        
        if (!existData) {
            sendErrorResponse(res, "INVALID_CREDENTIALS", 401);
            return
        }

        const isPasswordCorrect = bcrypt.compareSync(data.password, existData.password);

        if (!isPasswordCorrect) {
            sendErrorResponse(res, "INVALID_CREDENTIALS", 401);
            return
        }

        const JWT_SECRET = process.env.JWT_SECRET!;
        const token = jwt.sign({
            id: existData.id,
            role: existData.role,
        }, JWT_SECRET);


        sendSuccessResponse(res, { token });
        return
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG")
    }
});


export default authRouter