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
exports.login = void 0;
const client_1 = require("@prisma/client");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const validator_1 = __importDefault(require("validator"));
const prisma = new client_1.PrismaClient();
const login = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { email, password } = req.body;
        if (!validator_1.default.isEmail(email)) {
            return res.status(400).json({ message: "Invalid email format" });
        }
        const user = yield prisma.users.findFirst({
            where: { email, deleted_at: null },
        });
        if (!user)
            return res.status(404).json({ message: "User not found" });
        if (!user.password) {
            return res.status(500).json({ message: "User has no password set" });
        }
        const validPassword = yield bcryptjs_1.default.compare(password, user.password);
        if (!validPassword)
            return res.status(401).json({ message: "Invalid credentials" });
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret)
            throw new Error("JWT_SECRET not defined");
        const token = jsonwebtoken_1.default.sign({ userId: user.id.toString(), role: user.role }, // BigInt -> string
        jwtSecret, { expiresIn: "1d" });
        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user.id.toString(), // BigInt -> string
                email: user.email,
                role: user.role,
                plan_id: (_a = user.plan_id) === null || _a === void 0 ? void 0 : _a.toString(), // optional BigInt
            },
        });
    }
    catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
});
exports.login = login;
