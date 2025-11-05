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
exports.selectOrganization = exports.getOrganizations = void 0;
const client_1 = require("@prisma/client");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const prisma = new client_1.PrismaClient();
// GET /select-organization
const getOrganizations = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = BigInt(req.userId);
        // Get all teams for the user, include the organization
        const teams = yield prisma.teams.findMany({
            where: { user_id: userId, deleted_at: null },
            include: { organizations: true },
        });
        // Map to only include organization info and convert BigInt to string
        const organizations = teams.map(team => ({
            id: team.organizations.id.toString(),
            uuid: team.organizations.uuid,
            name: team.organizations.name,
            address: team.organizations.address,
            created_by: team.organizations.created_by.toString(),
        }));
        res.status(200).json({ organizations });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
});
exports.getOrganizations = getOrganizations;
const selectOrganization = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { uuid } = req.body;
        const userId = req.userId;
        const role = req.role;
        // Find organization by UUID
        const organization = yield prisma.organizations.findFirst({
            where: { uuid, deleted_at: null },
        });
        if (!organization) {
            return res.status(404).json({ message: "Organization not found" });
        }
        // Generate JWT token including organization
        const secret = process.env.JWT_SECRET;
        if (!secret)
            throw new Error("JWT_SECRET not defined");
        const token = jsonwebtoken_1.default.sign({
            userId,
            role,
            organizationId: organization.id.toString(), // BigInt -> string
            organizationUuid: organization.uuid,
        }, secret, { expiresIn: "1d" });
        res.status(200).json({
            message: "Organization selected",
            token,
            organization: {
                id: organization.id.toString(),
                uuid: organization.uuid,
                name: organization.name,
            },
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
});
exports.selectOrganization = selectOrganization;
