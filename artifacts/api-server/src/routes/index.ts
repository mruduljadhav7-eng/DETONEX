import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chemicalsRouter from "./chemicals";
import reactionsRouter from "./reactions";
import guideRouter from "./guide";
import precedentsRouter from "./precedents";

const router: IRouter = Router();

router.use(healthRouter);
router.use(chemicalsRouter);
router.use(reactionsRouter);
router.use(guideRouter);
router.use(precedentsRouter);

export default router;
