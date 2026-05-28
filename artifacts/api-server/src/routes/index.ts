import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chemicalsRouter from "./chemicals";
import reactionsRouter from "./reactions";
import guideRouter from "./guide";
import precedentsRouter from "./precedents";
import ballisticsRouter from "./ballistics";
import prefsRouter from "./prefs";

const router: IRouter = Router();

router.use(healthRouter);
router.use(chemicalsRouter);
router.use(reactionsRouter);
router.use(guideRouter);
router.use(precedentsRouter);
router.use(ballisticsRouter);
router.use(prefsRouter);

export default router;
