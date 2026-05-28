import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import router from "./routes";

const app: Express = express();

app.use(cors());
app.use(cookieParser());
// 16 MB JSON limit: the scan endpoint accepts an 8 MB binary image which
// expands to ~10.7 MB of base64; the wrapping JSON + data-URL prefix add a
// little more. We keep the body-parser limit strictly larger than the
// per-request scan cap (12 MB of base64, enforced inside the route) so that a
// clean 400 from the route — rather than an opaque 413 from the parser — is
// what the user sees when they push past the documented limit.
app.use(express.json({ limit: "16mb" }));
app.use(express.urlencoded({ extended: true, limit: "16mb" }));

app.use("/api", router);

export default app;
