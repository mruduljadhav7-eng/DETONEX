import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chemicalsRouter from "./chemicals";
import reactionsRouter from "./reactions";
import guideRouter from "./guide";

const router: IRouter = Router();

router.use(healthRouter);
router.use(chemicalsRouter);
router.use(reactionsRouter);
router.use(guideRouter);

export default router;
