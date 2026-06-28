import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chemicalsRouter from "./chemicals";
import reactionsRouter from "./reactions";
import guideRouter from "./guide";
import precedentsRouter from "./precedents";
import ballisticsRouter from "./ballistics";
import prefsRouter from "./prefs";
import authRouter from "./auth";
import aiRouter from "./ai";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(authRouter);
router.use(aiRouter);
router.use(adminRouter);
router.use(healthRouter);
router.use(chemicalsRouter);
router.use(reactionsRouter);
router.use(guideRouter);
router.use(precedentsRouter);
router.use(ballisticsRouter);
router.use(prefsRouter);

export default router;
