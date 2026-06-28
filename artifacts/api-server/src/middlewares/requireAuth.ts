import { type Request, type Response, type NextFunction } from "express";
import { jwtVerify } from "jose";
import type { Role } from "../lib/auth-db.js";

const JWT_SECRET = new TextEncoder().encode(
  process.env.DETONEX_JWT_SECRET ?? "detonex-dev-secret-change-in-production"
);

export interface AuthUser {
  id: number;
  username: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function verifyJwt(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return {
      id: Number(payload.sub),
      username: payload.username as string,
      role: payload.role as Role,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token =
    req.cookies?.["detonex_token"] ??
    req.headers.authorization?.replace("Bearer ", "");

  if (!token) {
    res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
    return;
  }

  const user = await verifyJwt(token);
  if (!user) {
    res.status(401).json({ error: "Unauthorized", message: "Invalid or expired session" });
    return;
  }

  req.user = user;
  next();
}

export function requireRole(...roles: Role[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    await requireAuth(req, res, () => {
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ error: "Forbidden", message: "Insufficient permissions" });
        return;
      }
      next();
    });
  };
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token =
    req.cookies?.["detonex_token"] ??
    req.headers.authorization?.replace("Bearer ", "");
  if (token) {
    req.user = (await verifyJwt(token)) ?? undefined;
  }
  next();
}

export { JWT_SECRET };
