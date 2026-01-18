import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { creatorOnly } from "../middleware/creator.middleware";
import type { AuthRequest, leaderboardUser } from "../lib/types";
import { AddDsaRequest, AddMcqRequest, CreateContestRequest, SubmitMcqRequest } from "../zod.schemas";
import { sendErrorResponse, sendSuccessResponse } from "../lib/responses";
import { db } from "../db/db";
import { contestsTable, dsaProblemsTable, mcqQuestionsTable, mcqSubmissionsTable, testCasesTable } from "../db/schema";

const contestRouter = Router();

contestRouter.post("/", authMiddleware, creatorOnly, async (req: AuthRequest, res) => {
    try {
        const { data, success } = CreateContestRequest.safeParse({
            ...req.body,
            endTime: new Date(req.body.endTime),
            startTime: new Date(req.body.startTime)
        });
        if (!success) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }
    

        const [createData] = await db.insert(contestsTable).values({
            title: data.title,
            description: data.description,
            start_time: new Date(data.startTime),
            end_time: new Date(data.endTime),
            creator_id: req.userId!,
        }).returning({ id: contestsTable.id });

        if (!createData) {
            throw new Error("DB ERROR: Failed to insert data in contests table");
        }

        sendSuccessResponse(res, {
            ...data,
            id: createData.id,
            creatorId: req.userId
        }, 201);
        return;
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG", 500);
    }
});

contestRouter.get("/:contestId", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const contestId = parseInt(req.params.contestId as string);
        if (!contestId) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }

        const data = await db.query.contestsTable.findFirst({
            where: (fields, { eq }) => {
                return eq(fields.id, contestId);
            },
            with: {
                mcqQuestions: true,
                dsaProblems: true
            }
        });

        if (!data) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }

        const responseData = {
            id: data.id,
            title: data.title,
            description: data.description,
            startTime: data.start_time,
            endTime: data.end_time,
            creatorId: data.creator_id,
            mcqs: data.mcqQuestions.map((q) => ({
                id: q.id,
                questionText: q.question_text,
                options: q.options,
                points: q.points
            })),
            dsaProblems: data.dsaProblems.map((p) => ({
                id: p.id,
                title: p.title,
                description: p.description,
                tags: p.tags,
                points: p.points,
                timeLimit: p.time_limit,
                memoryLimit: p.memory_limit
            }))
        };

        sendSuccessResponse(res, responseData, 200);
        return;
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG", 500);
    }
});

contestRouter.post("/:contestId/mcq", authMiddleware, creatorOnly, async (req: AuthRequest, res) => {
    try {
        const contestId = parseInt(req.params.contestId as string);

        const { data, success } = AddMcqRequest.safeParse(req.body);
        if (!success || isNaN(contestId)) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        const contestData = await db.query.contestsTable.findFirst({
            where: (fields, { eq }) => eq(fields.id, contestId)
        });

        if (!contestData) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }

        if (contestData.creator_id !== req.userId) {
            sendErrorResponse(res, "FORBIDDEN", 403);
            return;
        }

        const [createData] = await db.insert(mcqQuestionsTable).values({
            contest_id: contestId,
            question_text: data.questionText,
            options: data.options,
            correct_option_index: data.correctOptionIndex,
            points: data.points
        }).returning({ id: mcqQuestionsTable.id });

        if (!createData) {
            throw new Error("DB ERROR: Failed to insert data in mcq questions table");
        }

        sendSuccessResponse(res, {
            id: createData.id,
            contestId
        }, 201);
        return
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG", 500);
    }
});

contestRouter.post("/:contestId/mcq/:questionId/submit", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const contestId = parseInt(req.params.contestId as string);
        const questionId = parseInt(req.params.questionId as string);

        const { data, success } = SubmitMcqRequest.safeParse(req.body);
        if (!success || isNaN(contestId) || isNaN(questionId)) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        const contestData = await db.query.contestsTable.findFirst({
            where: (fields, { eq }) => eq(fields.id, contestId)
        });

        if (!contestData) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }

        if (new Date() > new Date(contestData.end_time) || new Date() < new Date(contestData.start_time)) {
            sendErrorResponse(res, "CONTEST_NOT_ACTIVE", 400);
            return;
        }

        if (req.role == "creator" && contestData.creator_id == req.userId) {
            sendErrorResponse(res, "FORBIDDEN", 403);
            return;
        }

        const existingSubmission = await db.query.mcqSubmissionsTable.findFirst({
            where: (fields, { eq, and }) => and(eq(fields.question_id, questionId), eq(fields.user_id, req.userId!))
        });

        if (existingSubmission) {
            sendErrorResponse(res, "ALREADY_SUBMITTED", 400);
            return;
        }

        const questionData = await db.query.mcqQuestionsTable.findFirst({
            where: ({ id }, { eq }) => eq(id, questionId)
        });

        if (!questionData || questionData.contest_id !== contestId) {
            sendErrorResponse(res, "QUESTION_NOT_FOUND", 404);
            return;
        }

        const isCorrect = questionData.correct_option_index == data.selectedOptionIndex;
        await db.insert(mcqSubmissionsTable).values({
            user_id: req.userId!,
            question_id: questionId,
            selected_option_index: data.selectedOptionIndex,
            is_correct: isCorrect,
            points_earned: isCorrect ? questionData.points : 0
        });

        sendSuccessResponse(res, {
            isCorrect,
            pointsEarned: isCorrect ? questionData.points : 0
        }, 201);
        return
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG", 500);
    }
});

contestRouter.post("/:contestId/dsa", authMiddleware, creatorOnly, async (req: AuthRequest, res) => {
    try {
        const contestId = parseInt(req.params.contestId as string);

        const { data, success } = AddDsaRequest.safeParse(req.body);
        if (!success || isNaN(contestId)) {
            sendErrorResponse(res, "INVALID_REQUEST", 400);
            return;
        }

        const contestData = await db.query.contestsTable.findFirst({
            where: (fields, { eq }) => eq(fields.id, contestId)
        });

        if (!contestData) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }

        if (contestData.creator_id !== req.userId) {
            sendErrorResponse(res, "FORBIDDEN", 403);
            return;
        }

        const [createData] = await db.insert(dsaProblemsTable).values({
            contest_id: contestId,
            title: data.title,
            description: data.description,
            tags: data.tags,
            points: data.points,
            time_limit: data.timeLimit,
            memory_limit: data.memoryLimit
        }).returning({ id: dsaProblemsTable.id });

        if (!createData) {
            throw new Error("DB ERROR: Failed to insert data in dsa problems table");
        }

        const testData = data.testCases.map(c=> ({
            problem_id: createData.id,
            input: c.input,
            expected_output: c.expectedOutput,
            is_hidden: c.isHidden
        }))
        await db.insert(testCasesTable).values(testData);

        sendSuccessResponse(res, { id: createData.id, contestId }, 201);
        return;
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG", 500);
    }
});

contestRouter.get("/:contestId/leaderboard", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const contestId = parseInt(req.params.contestId as string);
        if (isNaN(contestId)) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }
        const contestData = await db.query.contestsTable.findFirst({
            where: ({ id }, { eq }) => eq(id, contestId),
            with: {
                mcqQuestions: {
                    with: {
                        submission: true
                    }
                },
                dsaProblems: {
                    with: {
                        submission: true
                    }
                },
            },
        });

        if (!contestData) {
            sendErrorResponse(res, "CONTEST_NOT_FOUND", 404);
            return;
        }

        // I have created a record where i maintain the total points of user earned in mcq
        const TotalPoints: Record<number, number> = {}
        contestData.mcqQuestions.forEach((mcq) => {
            mcq.submission.forEach(s => {
                TotalPoints[s.user_id] = (TotalPoints[s.user_id] ?? 0) + s.points_earned!;
            })
        })

        const DSARecords: Record<number, number[]> = {}

        // here i do the same but due to multiple submissions i have keep record of previous submissions hence using array for it 
        contestData.dsaProblems.forEach((problem, i) => {
            problem.submission.forEach((sub) => {
                const temp = [...(DSARecords[sub.user_id] ?? [0])];
                temp[i] = (temp[i] ?? 0) < sub.points_earned! ? sub.points_earned! : (temp[i] ?? 0);
                DSARecords[sub.user_id] = temp;
            })
        });

        Object.entries(DSARecords).forEach(entry => {
            const id = parseInt(entry[0]);
            const pointArray = entry[1];
            pointArray.forEach(p => {
                TotalPoints[id] = (TotalPoints[id] ?? 0) + p; 
            })
        })

        const UserData = await db.query.usersTable.findMany({
            where: ({id}, { inArray } ) => inArray(id, Object.keys(TotalPoints).map(d=>parseInt(d)))
        });
        
        let start = 1;
        let lastScore = 0;
        let FinalArray : leaderboardUser[] = Object.entries(TotalPoints).toSorted((a,b) => b[1] - a[1]).map((entry) => {
            const id = parseInt(entry[0]);
            const points = entry[1];
            const name = UserData.find(u => u.id == id)?.name || "John Doe";
            if (start == 1) {
                start++;
                lastScore = points;
                return {
                    userId: id,
                    name,
                    totalPoints: points,
                    rank: 1
                }
            }
            else if (points == lastScore) {
                return {
                    userId: id,
                    name,
                    totalPoints: points,
                    rank: start-1
                }
            }
            else {
                start++;
                return {
                    userId: id,
                    name,
                    totalPoints: points,
                    rank: start-1
                }
            }
        })

        sendSuccessResponse(res, FinalArray, 200);
        return
    }
    catch (err) {
        console.log(err);
        sendErrorResponse(res, "SOMETHING_WENT_WRONG", 500);
    }
})


export default contestRouter;
