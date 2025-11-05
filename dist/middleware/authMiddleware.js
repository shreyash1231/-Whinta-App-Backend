"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyTokenAndSubscription = exports.verifyToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
const verifyToken = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Unauthorized: No token provided" });
        }
        const token = authHeader.split(" ")[1];
        const secret = process.env.JWT_SECRET;
        if (!secret)
            throw new Error("JWT_SECRET not defined");
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        // Get user from database
        const user = yield prisma.users.findUnique({
            where: { id: BigInt(decoded.userId) },
        });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        // Attach userId & role to req
        req.userId = user.id.toString(); // BigInt -> string
        req.role = user.role;
        next();
    }
    catch (error) {
        console.error("Token verification error:", error);
        return res.status(401).json({ message: "Unauthorized", error: error.message });
    }
});
exports.verifyToken = verifyToken;
const verifyTokenAndSubscription = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Unauthorized: No token provided" });
        }
        const token = authHeader.split(" ")[1];
        const secret = process.env.JWT_SECRET;
        if (!secret)
            throw new Error("JWT_SECRET not defined");
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        // Fetch user
        const user = yield prisma.users.findUnique({
            where: { id: BigInt(decoded.userId) },
        });
        if (!user)
            return res.status(404).json({ message: "User not found" });
        req.userId = user.id.toString();
        req.role = user.role;
        // Get organization from token
        const organizationId = decoded.organizationId;
        if (!organizationId) {
            return res.status(400).json({ message: "Organization not selected" });
        }
        req.organizationId = organizationId.toString();
        // Check subscription
        const subscription = yield prisma.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) },
            orderBy: { valid_until: "desc" },
        });
        if (!subscription || subscription.status !== "active") {
            return res.status(403).json({ message: "Subscription inactive or expired" });
        }
        next();
    }
    catch (error) {
        console.error("Auth & subscription middleware error:", error);
        return res.status(401).json({ message: "Unauthorized", error: error.message });
    }
});
exports.verifyTokenAndSubscription = verifyTokenAndSubscription;
