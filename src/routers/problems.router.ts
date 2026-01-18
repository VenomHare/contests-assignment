import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import type { AuthRequest } from "../lib/types";
import { sendErrorResponse, sendSuccessResponse } from "../lib/responses";
import { db } from "../db/db";
import { SubmitDsaRequest } from "../zod.schemas";

const problemsRouter = Router()

problemsRouter.get("/:problemId", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const problemId = parseInt(req.params.problemId as string);
        if (isNaN(problemId)) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        const dsaProblemData = await db.query.dsaProblemsTable.findFirst({
            where: ({ id }, { eq }) => eq(id, problemId),
            with: {
                testCases: true
            }
        });

        if (!dsaProblemData) {
            sendErrorResponse(res, "PROBLEM_NOT_FOUND", 404);
            return;
        }

        const visibleTestCases = dsaProblemData.testCases.filter(t => !t.is_hidden).map((t) => ({
            input: t.input,
            expectedOutput: t.expected_output
        }))

        const responseData = {
            id: dsaProblemData.id,
            contestId: dsaProblemData.contest_id,
            title: dsaProblemData.title,
            description: dsaProblemData.description,
            tags: dsaProblemData.tags,
            points: dsaProblemData.points,
            timeLimit: dsaProblemData.time_limit,
            memoryLimit: dsaProblemData.memory_limit,
            visibleTestCases
        };

        sendSuccessResponse(res, responseData, 200);
        return;
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG");
    }
});


const status_array = ['accepted', 'wrong_answer', 'time_limit_exceeded', 'runtime_error']

problemsRouter.post("/:problemId/submit", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const problemId = parseInt(req.params.problem_id as string);
        const { data, success } = SubmitDsaRequest.safeParse(req.body);
        if (!success || isNaN(problemId)) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        if (req.role == "creator") {
            sendErrorResponse(res, "FORBIDDEN", 403);
            return;
        }

        const problemData = await db.query.dsaProblemsTable.findFirst({
            where: ({ id }, { eq }) => eq(id, problemId),
            with: {
                testCases: true
            }
        })

        if (!problemData) {
            sendErrorResponse(res, "PROBLEM_NOT_FOUND", 404);
            return;
        }

        const contestData = await db.query.contestsTable.findFirst({
            where: (fields, { eq }) => eq(fields.id, problemData.contest_id)
        });

        if (!contestData) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }

        if (new Date() > new Date(contestData.end_time) || new Date() < new Date(contestData.start_time)) {
            sendErrorResponse(res, "CONTEST_NOT_ACTIVE", 400);
            return;
        }

        //mock evaluation
        let totalTestCases = 0;
        problemData.testCases.forEach((test) => {
            totalTestCases += parseInt(test.input?.split('\n')[0]!);
        })

        const currentStatus = status_array[Math.max(Math.floor(Math.random() * status_array.length), 0)];
        let pointsEarned = 0;
        let testCasesPassed = 0;

        if (currentStatus == "accepted")
        {   
            testCasesPassed = totalTestCases;
            pointsEarned = problemData.points!;
        }
        else if (currentStatus == "wrong_answer") {
            testCasesPassed = Math.max(0, Math.floor(Math.random() * totalTestCases - 1));
            pointsEarned = Math.floor((testCasesPassed / totalTestCases) * (problemData.points!))
        }
        
        sendSuccessResponse(res, {
            status: currentStatus,
            pointsEarned,
            testCasesPassed,
            totalTestCases
        }, 201);
        return
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG");
    }
});

export default problemsRouter;
