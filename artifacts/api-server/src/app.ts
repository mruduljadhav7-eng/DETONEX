import express, { type Express } from "express";
import cors from "cors";
import router from "./routes";

const app: Express = express();

app.use(cors());
// 12 MB JSON limit: the scan endpoint accepts up to ~10.7 MB base64-encoded
// images (the UI caps uploads at 8 MB binary). Without this, every real
// image scan fails with HTTP 413 PayloadTooLargeError from body-parser's
// default 100 KB limit.
app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ extended: true, limit: "12mb" }));

app.use("/api", router);

export default app;
