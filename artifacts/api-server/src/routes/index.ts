import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chemicalsRouter from "./chemicals";
import reactionsRouter from "./reactions";

const router: IRouter = Router();

router.use(healthRouter);
router.use(chemicalsRouter);
router.use(reactionsRouter);

export default router;
