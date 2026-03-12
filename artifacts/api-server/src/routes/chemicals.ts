import { Router, type IRouter } from "express";
import { CHEMICALS } from "../data/chemicals";

const router: IRouter = Router();

router.get("/chemicals", (_req, res) => {
  res.json(CHEMICALS);
});

export default router;
