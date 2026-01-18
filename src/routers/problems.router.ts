import e, { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import type { AuthRequest } from "../lib/types";
import { sendErrorResponse, sendSuccessResponse } from "../lib/responses";
import { db } from "../db/db";
import { SubmitDsaRequest } from "../zod.schemas";
import { processTwoSumJSwithDocker } from "../lib/process";

const problemsRouter = Router()

problemsRouter.get("/:problemId", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const problemId = parseInt(req.params.problemId as string);
        if (isNaN(problemId)) {
            sendErrorResponse(res, "PROBLEM_NOT_FOUND", 404);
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
        const problemId = parseInt(req.params.problemId as string);

        if (isNaN(problemId)) {
            sendErrorResponse(res, "PROBLEM_NOT_FOUND", 404);
            return;
        }

        const { data, success } = SubmitDsaRequest.safeParse(req.body);
        if (!success) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        const problemData = await db.query.dsaProblemsTable.findFirst({
            where: ({ id }, { eq }) => eq(id, problemId),
            with: {
                testCases: true,
                contest: true
            }
        })

        if (!problemData) {
            sendErrorResponse(res, "PROBLEM_NOT_FOUND", 404);
            return;
        }

        if (req.role == "creator" && problemData.contest.creator_id == req.userId) {
            sendErrorResponse(res, "FORBIDDEN", 403);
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
        let testCasesPassed = 0;
        let currentStatus;

        for (let x= 0; x < problemData.testCases.length; x++) {
            const test = problemData.testCases[x];
            if (!test) {
                continue;
            }   
            const splits = test.input!.split('\n');
            const currentCases = parseInt(splits[0]!);
            totalTestCases += currentCases;
            console.log(test.input);
            for (let i = 1; i <= currentCases; i++) {
                const target = parseInt(splits[(i * 2) - 1]!.split(" ")[1]!);
                const nums = splits[(i * 2)]!.split(" ").map(n => parseInt(n));
                const { status } = await processTwoSumJSwithDocker(target, nums, data.code, problemData.time_limit || 3000, test.expected_output.split("\n")[i - 1]!, test.input!, test.expected_output);
                if (status == "time_limit_exceeded" || status == "runtime_error") {
                    currentStatus = status;
                    break;
                }
                else if (status == "accepted") {
                    testCasesPassed += 1;
                }
            }
        }
        if (!(currentStatus == "time_limit_exceeded" || currentStatus == "runtime_error")) {
            currentStatus = totalTestCases == testCasesPassed ? "accepted" : "wrong_answer";
        }
        let pointsEarned = Math.floor((testCasesPassed / totalTestCases) * (problemData.points!))
        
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
