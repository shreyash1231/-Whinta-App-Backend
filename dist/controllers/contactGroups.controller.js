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
Object.defineProperty(exports, "__esModule", { value: true });
exports.createContactGroup = exports.getContactGroups = void 0;
const client_1 = require("@prisma/client");
const uuid_1 = require("uuid");
const prisma = new client_1.PrismaClient();
function convertBigIntToString(obj) {
    if (Array.isArray(obj))
        return obj.map(convertBigIntToString);
    if (obj && typeof obj === "object" && !(obj instanceof Date)) {
        return Object.fromEntries(Object.entries(obj).map(([k, v]) => [
            k,
            typeof v === "bigint" ? v.toString() : convertBigIntToString(v),
        ]));
    }
    return obj;
}
const getContactGroups = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.organizationId) {
            return res.status(400).json({
                success: false,
                message: "Missing organizationId from middleware.",
            });
        }
        const organization_id = Number(req.organizationId);
        //  Pagination setup
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        // Fetch paginated groups
        const groups = yield prisma.contact_groups.findMany({
            where: { organization_id, deleted_at: null },
            orderBy: { name: "asc" },
            skip,
            take: limit,
        });
        // Get total count of groups
        const totalGroups = yield prisma.contact_groups.count({
            where: { organization_id, deleted_at: null },
        });
        // Return response
        return res.status(200).json({
            success: true,
            message: "Contact groups fetched successfully.",
            page,
            limit,
            total_groups: totalGroups,
            total_pages: Math.ceil(totalGroups / limit),
            data: convertBigIntToString(groups),
        });
    }
    catch (error) {
        console.error("Error fetching contact groups:", error);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
});
exports.getContactGroups = getContactGroups;
const createContactGroup = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name } = req.body;
        const organization_id = Number(req.organizationId);
        const created_by = Number(req.userId);
        if (!name || typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Group name is required.",
            });
        }
        // Check for duplicate within same organization
        const existingGroup = yield prisma.contact_groups.findFirst({
            where: {
                name: name.trim(),
                organization_id,
                deleted_at: null,
            },
        });
        if (existingGroup) {
            return res.status(409).json({
                success: false,
                message: "A group with this name already exists in your organization.",
            });
        }
        const newGroup = yield prisma.contact_groups.create({
            data: {
                uuid: (0, uuid_1.v4)(),
                name: name.trim(),
                organization_id,
                created_by,
                created_at: new Date(),
                updated_at: new Date()
            },
        });
        return res.status(201).json({
            success: true,
            message: "Group created successfully.",
            group: convertBigIntToString(newGroup),
        });
    }
    catch (error) {
        console.error("Error creating group:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
});
exports.createContactGroup = createContactGroup;
