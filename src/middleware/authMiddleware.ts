import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  userId?: string;
  role?: string;
}

export interface AuthRequest extends Request {
  userId?: string;
  role?: string;
  organizationId?: string;
}
export const verifyToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized: No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET not defined");

    const decoded: any = jwt.verify(token, secret);

    // Get user from database
    const user = await prisma.users.findUnique({
      where: { id: BigInt(decoded.userId) },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Attach userId & role to req
    req.userId = user.id.toString(); // BigInt -> string
    req.role = user.role;

    next();
  } catch (error: any) {
    console.error("Token verification error:", error);
    return res.status(401).json({ message: "Unauthorized", error: error.message });
  }
};



export const verifyTokenAndSubscription = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized: No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET not defined");

    const decoded: any = jwt.verify(token, secret);

    // Fetch user
    const user = await prisma.users.findUnique({
      where: { id: BigInt(decoded.userId) },
    });

    if (!user) return res.status(404).json({ message: "User not found" });

    req.userId = user.id.toString();
    req.role = user.role;

    // Get organization from token
    const organizationId = decoded.organizationId;
    if (!organizationId) {
      return res.status(400).json({ message: "Organization not selected" });
    }
    req.organizationId = organizationId.toString();

    // Check subscription
    const subscription = await prisma.subscriptions.findFirst({
      where: { organization_id: BigInt(organizationId) },
      orderBy: { valid_until: "desc" },
    });

    if (!subscription || subscription.status !== "active") {
      return res.status(403).json({ message: "Subscription inactive or expired" });
    }

    next();
  } catch (error: any) {
    console.error("Auth & subscription middleware error:", error);
    return res.status(401).json({ message: "Unauthorized", error: error.message });
  }
};