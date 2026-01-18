import 'dotenv/config';
import express from 'express'
import cors from "cors"
import authRouter from './routers/auth.router';
import contestRouter from './routers/contest.router';
import problemsRouter from './routers/problems.router';

const app = express()
app.use(express.json())
app.use(cors())

app.use((req,res,next) => {
    console.log(req.method, req.path, JSON.stringify(req.body));
    next();
});

app.use("/api/auth", authRouter);
app.use("/api/contests", contestRouter);
app.use("/api/problems", problemsRouter);
app.listen(3000, () => { console.log("⚙️ Running on Port 3000") })
