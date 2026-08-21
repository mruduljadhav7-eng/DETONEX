import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chemicalsRouter from "./chemicals";
import ballisticsRouter from "./ballistics";
import prefsRouter from "./prefs";
import reactionsRouter from "./reactions";
import guideRouter from "./guide";
import precedentsRouter from "./precedents";
import authRouter from "./auth";
import aiRouter from "./ai";
import adminRouter from "./admin";

const router: IRouter = Router();

// Core routes always mounted
router.use(authRouter);
router.use(aiRouter);
router.use(adminRouter);
router.use(healthRouter);
router.use(chemicalsRouter);
router.use(ballisticsRouter);
router.use(prefsRouter);
// Chem Suite retains the Virtual Lab and Retrosynthesis workflows on this shared API.
// Mount after Ballistics so its migrated design endpoint remains authoritative.
router.use(reactionsRouter);
router.use(guideRouter);
router.use(precedentsRouter);

export default router;
