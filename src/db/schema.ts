import { relations } from "drizzle-orm";
import { boolean, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, varchar } from "drizzle-orm/pg-core";
import dotenv from 'dotenv'
dotenv.config();

export const userRole = pgEnum("user_role", ["creator","contestee"]);

export const usersTable = pgTable("users", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    password: varchar().notNull(),
    role: userRole(),
    created_at: timestamp().defaultNow()
});

export const contestsTable = pgTable("contests", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    title: varchar().notNull(),
    description: text().notNull(),
    creator_id: integer().notNull(),
    start_time: timestamp().notNull(),
    end_time: timestamp().notNull(),
    created_at: timestamp().defaultNow()
});

export const mcqQuestionsTable = pgTable("mcq_questions", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    contest_id: integer().notNull().references(() => contestsTable.id),
    question_text: varchar().notNull(),
    options: jsonb(),
    correct_option_index: integer().notNull(),
    points: integer().default(1),
    created_at: timestamp().defaultNow()
});

export const dsaProblemsTable = pgTable("dsa_problems", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    contest_id: integer().notNull().references(() => contestsTable.id),
    title: varchar().notNull(),
    description: varchar().notNull(),
    tags: jsonb(),
    points: integer().default(100),
    time_limit: integer().default(2000),
    memory_limit: integer().default(256),
    created_at: timestamp().defaultNow()
});

export const testCasesTable = pgTable("test_cases", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    problem_id: integer().notNull().references(() => dsaProblemsTable.id),
    input: varchar(),
    expected_output: varchar().notNull(),
    is_hidden: boolean().default(false),
    created_at: timestamp().defaultNow()
});

export const mcqSubmissionsTable = pgTable("mcq_submissions", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    user_id: integer().notNull().references(() => usersTable.id),
    question_id: integer().notNull().references(()=> mcqQuestionsTable.id),
    selected_option_index: integer().notNull(),
    is_correct: boolean().notNull(),
    points_earned: integer().default(0),
    submitted_at: timestamp().defaultNow()
}, (t) => [
    unique("unique_user_question").on(t.question_id, t.user_id)
]);

export const dsaSubmissionsTable = pgTable("dsa_submission", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    user_id: integer().notNull().references(() => usersTable.id),
    problem_id: integer().notNull().references(() => dsaProblemsTable.id),
    code: text().notNull(),
    language: varchar({ length: 50 }).notNull(),
    status: varchar({ length: 50 }).notNull(),
    points_earned: integer().default(0),
    test_cases_passed: integer().default(0),
    total_test_cases: integer().default(0),
    execution_time: integer(),
    submitted_at: timestamp().defaultNow()
});

export const userRelations = relations(usersTable, ({ many }) => ({
    contests: many(contestsTable),
    dsaSubmissions: many(dsaSubmissionsTable),
    mcqSubmissions: many(mcqSubmissionsTable)
}));

export const contestRelations = relations(contestsTable, ({ many }) => ({
    mcqQuestions: many(mcqQuestionsTable),
    dsaProblems: many(dsaProblemsTable)
}));

export const mcqQuestionsRelations = relations(mcqQuestionsTable, ({ one, many }) => ({
    contest: one(contestsTable, {
        references:  [contestsTable.id],
        fields: [mcqQuestionsTable.contest_id]
    }),
    submission: many(mcqSubmissionsTable)
}));

export const dsaProblemsRelations = relations(dsaProblemsTable, ({ one, many }) => ({
    contest: one(contestsTable, {
        fields: [dsaProblemsTable.contest_id],
        references: [contestsTable.id]
    }),
    submission: many(dsaSubmissionsTable),
    testCases: many(testCasesTable)
}));

export const TestCasesRelations = relations(testCasesTable, ({ one, many }) => ({
    problems: one(dsaProblemsTable, {
        fields: [testCasesTable.problem_id],
        references: [dsaProblemsTable.id]
    }),
}));

export const mcqSubmissionsRelations = relations(mcqSubmissionsTable, ({ one, many }) => ({
    mcqQuestions: one(mcqQuestionsTable, {
        fields: [mcqSubmissionsTable.question_id],
        references: [mcqQuestionsTable.id]
    }),
    user: one(usersTable, {
        fields: [mcqSubmissionsTable.user_id],
        references: [usersTable.id]
    })
}));


export const dsaSubmissionsRelations = relations(dsaSubmissionsTable, ({ one, many }) => ({
    dsaProblem: one(dsaProblemsTable, {
        fields: [dsaSubmissionsTable.problem_id],
        references: [dsaProblemsTable.id]
    }),
    user: one(usersTable, {
        fields: [dsaSubmissionsTable.user_id],
        references: [usersTable.id]
    })
}));
