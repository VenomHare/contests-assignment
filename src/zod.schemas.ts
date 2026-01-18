import z from "zod";

export const SignupBodyRequest = z.object({
    name: z.string(),
    email: z.email(),
    password: z.string().min(6),
    role: z.enum(["contestee", "creator"]).optional()
});

export const LoginBodyRequest = z.object({
    email: z.email(),
    password: z.string().min(6),
});

export const CreateContestRequest = z.object({
    title: z.string(),
    description: z.string(),
    startTime: z.date(),
    endTime: z.date().min(new Date())
});

export const AddMcqRequest = z.object({
    questionText: z.string(),
    options: z.array(z.string()).nonempty(),
    correctOptionIndex: z.number().min(0).max(3),
    points: z.number()
});

export const SubmitMcqRequest = z.object({
    selectedOptionIndex: z.number().min(0)
});

export const testCaseZodObject = z.object({
    input: z.string(),
    expectedOutput: z.string(),
    isHidden: z.boolean()
})

export const AddDsaRequest = z.object({
    title: z.string(),
    description: z.string(),
    tags: z.array(z.string()),
    points: z.number(),
    timeLimit: z.number(),
    memoryLimit: z.number(),
    testCases: z.array(z.object({
        input: z.string(),
        expectedOutput: z.string(),
        isHidden: z.boolean()
    })).nonempty()
});

export const SubmitDsaRequest = z.object({
    code: z.string().min(1),
    language: z.string().max(50)
});
