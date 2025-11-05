"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
exports.exportContactsCsv = exports.deleteContacts = exports.updateContact = exports.uploadContactsFromExcel = exports.createContact = exports.getContactByUuid = exports.getAllContacts = void 0;
const client_1 = require("@prisma/client");
const XLSX = __importStar(require("xlsx"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const sync_1 = require("csv-stringify/sync"); // npm i csv-stringify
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
const getAllContacts = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.organizationId) {
            return res.status(400).json({ message: "Missing organizationId" });
        }
        const orgIdNum = Number(req.organizationId);
        // Pagination setup
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        // Fetch paginated contacts
        const contacts = yield prisma.contacts.findMany({
            where: { organization_id: orgIdNum, deleted_at: null },
            orderBy: { latest_chat_created_at: "desc" },
            skip,
            take: limit,
        });
        // Count total contacts for pagination metadata
        const totalContacts = yield prisma.contacts.count({
            where: { organization_id: orgIdNum, deleted_at: null },
        });
        // Return paginated response
        res.json(convertBigIntToString({
            page,
            limit,
            totalContacts,
            totalPages: Math.ceil(totalContacts / limit),
            data: contacts,
        }));
    }
    catch (error) {
        console.error("Get contacts error:", error);
        res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
});
exports.getAllContacts = getAllContacts;
const getContactByUuid = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { uuid } = req.params; // contact UUID from route
        const organizationId = req.organizationId; // from middleware
        if (!uuid) {
            return res.status(400).json({ message: "Missing contact UUID" });
        }
        if (!organizationId) {
            return res.status(400).json({ message: "Missing organizationId" });
        }
        // Fetch contact for this organization
        const contact = yield prisma.contacts.findFirst({
            where: {
                uuid: String(uuid),
                organization_id: Number(organizationId),
                deleted_at: null, // exclude deleted contacts
            },
        });
        if (!contact) {
            return res.status(404).json({ message: "Contact not found" });
        }
        // Convert BigInt fields to string before sending
        res.status(200).json({
            success: true,
            contact: convertBigIntToString(contact),
        });
    }
    catch (error) {
        console.error("Error fetching contact:", error);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
});
exports.getContactByUuid = getContactByUuid;
const createContact = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { first_name, last_name, phone, email, street, city, state, zip, country, metadata, group, file, } = req.body;
        const organization_id = Number(req.organizationId);
        const created_by = Number(req.userId);
        // 1️Validate mandatory fields
        if (!first_name || !last_name || !phone) {
            return res.status(400).json({
                success: false,
                message: "first_name, last_name, and phone are mandatory.",
            });
        }
        // 2️Check if contact already exists (by phone)
        const existingContact = yield prisma.contacts.findFirst({
            where: { phone, email, organization_id },
        });
        if (existingContact) {
            return res.status(409).json({
                success: false,
                message: "Contact with this phone number already exists.",
                contact: convertBigIntToString(existingContact),
            });
        }
        // 3️Check if contact group UUID exists
        let contactGroupId = null;
        if (group) {
            const contactGroup = yield prisma.contact_groups.findUnique({
                where: { uuid: group },
            });
            if (!contactGroup) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid contact group UUID.",
                });
            }
            contactGroupId = Number(contactGroup.id);
        }
        // 4Prepare address + metadata
        const addressObj = { street, city, state, zip, country };
        const metadataObj = metadata || {};
        // 5Insert new contact
        const newContact = yield prisma.contacts.create({
            data: {
                uuid: crypto_1.default.randomUUID(),
                organization_id,
                first_name,
                last_name,
                phone,
                email,
                address: JSON.stringify(addressObj),
                metadata: JSON.stringify(metadataObj),
                contact_group_id: contactGroupId,
                is_favorite: 0,
                ai_assistance_enabled: false,
                created_by,
                created_at: new Date(),
                updated_at: new Date(),
            },
        });
        // Convert BigInt to String before sending
        const safeContact = convertBigIntToString(newContact);
        return res.status(201).json({
            success: true,
            message: "Contact created successfully.",
            contact: Object.assign(Object.assign({}, safeContact), { address: JSON.parse(newContact.address || "{}"), metadata: JSON.parse(newContact.metadata || "{}") }),
        });
    }
    catch (error) {
        console.error("Error creating contact:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error.",
            error: error.message,
        });
    }
});
exports.createContact = createContact;
const uploadContactsFromExcel = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const filePath = (_a = req.file) === null || _a === void 0 ? void 0 : _a.path;
        if (!filePath) {
            return res.status(400).json({ success: false, message: "Excel file is required" });
        }
        const organization_id = Number(req.organizationId);
        const created_by = Number(req.userId);
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
        const createdContacts = [];
        const failedContacts = [];
        for (const row of rows) {
            try {
                const first_name = row["First name"] ? String(row["First name"]).trim() : "";
                const last_name = row["Last name"] ? String(row["Last name"]).trim() : "";
                const phone = row["Phone"] ? String(row["Phone"]).trim() : "";
                const email = row["Email"] ? String(row["Email"]).trim() : "";
                const groupName = row["Group name"] ? String(row["Group name"]).trim() : "";
                const street = row["Street"] ? String(row["Street"]).trim() : "";
                const city = row["City"] ? String(row["City"]).trim() : "";
                const state = row["State"] ? String(row["State"]).trim() : "";
                const zip = row["Zip"] ? String(row["Zip"]).trim() : "";
                const country = row["Country"] ? String(row["Country"]).trim() : "";
                // Validate mandatory fields
                if (!first_name || !last_name || !phone) {
                    throw new Error("Missing mandatory fields: first_name, last_name, or phone");
                }
                // Check duplicate
                const existing = yield prisma.contacts.findFirst({
                    where: { phone, organization_id },
                });
                if (existing) {
                    throw new Error("Duplicate phone number");
                }
                // Check contact group
                let contactGroupId = null;
                if (groupName) {
                    const group = yield prisma.contact_groups.findFirst({
                        where: { name: groupName, organization_id },
                    });
                    if (!group) {
                        throw new Error(`Group "${groupName}" not found`);
                    }
                    contactGroupId = Number(group.id);
                }
                // Prepare address
                const addressObj = { street, city, state, zip, country };
                // Create contact
                const contact = yield prisma.contacts.create({
                    data: {
                        uuid: crypto_1.default.randomUUID(),
                        organization_id,
                        first_name,
                        last_name,
                        phone,
                        email,
                        address: JSON.stringify(addressObj),
                        metadata: JSON.stringify({}),
                        contact_group_id: contactGroupId,
                        is_favorite: 0,
                        ai_assistance_enabled: false,
                        created_by,
                        created_at: new Date(),
                        updated_at: new Date(),
                    },
                });
                createdContacts.push(convertBigIntToString(contact));
            }
            catch (err) {
                // Catch row-level error and continue with next row
                failedContacts.push({
                    row,
                    error: err.message || "Unknown error",
                });
            }
        }
        // Clean up uploaded file
        fs_1.default.unlinkSync(filePath);
        // Return result
        return res.status(200).json({
            success: true,
            message: "Contacts processed",
            total_rows: rows.length,
            created_count: createdContacts.length,
            failed_count: failedContacts.length,
            created_contacts: createdContacts,
            failed_contacts: failedContacts,
        });
    }
    catch (error) {
        console.error("Error uploading contacts:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
});
exports.uploadContactsFromExcel = uploadContactsFromExcel;
const updateContact = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { uuid } = req.params;
        const { first_name, last_name, phone, email, street, city, state, zip, country, metadata, group, } = req.body;
        const organization_id = Number(req.organizationId);
        const updated_by = Number(req.userId);
        if (!uuid) {
            return res.status(400).json({ success: false, message: "Contact UUID is required" });
        }
        // 1️Validate mandatory fields
        if (!first_name || !last_name || !phone) {
            return res.status(400).json({
                success: false,
                message: "first_name, last_name, and phone are mandatory.",
            });
        }
        // 2️Check if contact exists
        const contact = yield prisma.contacts.findFirst({
            where: { uuid, organization_id },
        });
        if (!contact) {
            return res.status(404).json({ success: false, message: "Contact not found" });
        }
        // 3️Check for duplicate phone/email (excluding current contact)
        const duplicate = yield prisma.contacts.findFirst({
            where: {
                organization_id,
                phone,
                email,
                NOT: { id: contact.id },
            },
        });
        if (duplicate) {
            return res.status(409).json({
                success: false,
                message: "Another contact with this phone/email already exists.",
                contact: convertBigIntToString(duplicate),
            });
        }
        // 4Handle contact group
        let contactGroupId = null;
        if (group) {
            const contactGroup = yield prisma.contact_groups.findUnique({
                where: { uuid: group },
            });
            if (!contactGroup) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid contact group UUID.",
                });
            }
            contactGroupId = Number(contactGroup.id);
        }
        // 5Prepare address + metadata
        const addressObj = { street, city, state, zip, country };
        const metadataObj = metadata || {};
        // 6Update the contact
        const updatedContact = yield prisma.contacts.update({
            where: { id: contact.id },
            data: {
                first_name,
                last_name,
                phone,
                email,
                address: JSON.stringify(addressObj),
                metadata: JSON.stringify(metadataObj),
                contact_group_id: contactGroupId,
                updated_at: new Date(),
            },
        });
        const safeContact = convertBigIntToString(updatedContact);
        return res.status(200).json({
            success: true,
            message: "Contact updated successfully.",
            contact: Object.assign(Object.assign({}, safeContact), { address: JSON.parse(updatedContact.address || "{}"), metadata: JSON.parse(updatedContact.metadata || "{}") }),
        });
    }
    catch (error) {
        console.error("Error updating contact:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error.",
            error: error.message,
        });
    }
});
exports.updateContact = updateContact;
const deleteContacts = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { uuids } = req.body; // array of UUIDs
        const organization_id = Number(req.organizationId);
        if (!uuids || !Array.isArray(uuids) || uuids.length === 0) {
            return res.status(400).json({
                success: false,
                message: "An array of UUIDs is required",
            });
        }
        const deletedContacts = [];
        const notFound = [];
        for (const rawUuid of uuids) {
            const uuid = rawUuid.trim(); // trim spaces
            const contact = yield prisma.contacts.findFirst({
                where: { uuid, organization_id, deleted_at: null },
            });
            if (!contact) {
                notFound.push(uuid);
                continue;
            }
            const deleted = yield prisma.contacts.update({
                where: { id: contact.id },
                data: { deleted_at: new Date() },
            });
            deletedContacts.push(convertBigIntToString(deleted));
        }
        return res.status(200).json({
            success: true,
            message: "Contacts deletion processed",
            deleted_count: deletedContacts.length,
            not_found_count: notFound.length,
            deleted_contacts: deletedContacts,
            not_found_uuids: notFound,
        });
    }
    catch (error) {
        console.error("Error deleting contacts:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
});
exports.deleteContacts = deleteContacts;
const exportContactsCsv = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { uuids } = req.body;
        const organization_id = Number(req.organizationId);
        if (!uuids || !Array.isArray(uuids) || uuids.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Array of UUIDs is required",
            });
        }
        const foundContacts = [];
        const notFoundUuids = [];
        // Preload all groups for this organization (for name lookup)
        const groups = yield prisma.contact_groups.findMany({
            where: { organization_id, deleted_at: null },
            select: { id: true, name: true },
        });
        const groupMap = new Map(groups.map((g) => [Number(g.id), g.name]));
        // Loop through each UUID and find contact
        for (const uuid of uuids) {
            const contact = yield prisma.contacts.findFirst({
                where: { uuid, organization_id, deleted_at: null },
            });
            if (!contact) {
                notFoundUuids.push(uuid);
                continue;
            }
            foundContacts.push(convertBigIntToString(contact));
        }
        if (!foundContacts.length) {
            return res.status(404).json({
                success: false,
                message: "No valid contacts found for the provided UUIDs",
                not_found_uuids: notFoundUuids,
            });
        }
        // Prepare CSV data
        const records = foundContacts.map((c) => {
            const address = c.address ? JSON.parse(c.address) : {};
            const groupName = c.contact_group_id
                ? groupMap.get(Number(c.contact_group_id)) || ""
                : "";
            return {
                UUID: c.uuid,
                "First name": c.first_name || "",
                "Last name": c.last_name || "",
                Phone: c.phone || "",
                Email: c.email || "",
                "Group name": groupName,
                Label: "",
                Street: address.street || "",
                City: address.city || "",
                State: address.state || "",
                Zip: address.zip || "",
                Country: address.country || "",
                "Created At": c.created_at
                    ? new Date(c.created_at).toLocaleString()
                    : "",
            };
        });
        // Convert records to CSV string (in memory)
        const csv = (0, sync_1.stringify)(records, { header: true });
        // Set response headers for browser download
        res.setHeader("Content-Disposition", "attachment; filename=contacts_export.csv");
        res.setHeader("Content-Type", "text/csv");
        // Send CSV directly to frontend
        res.status(200).send(csv);
        // Optional: Log details
        console.log({
            success: true,
            message: "Contacts export processed",
            total_uuids: uuids.length,
            exported_count: foundContacts.length,
            not_found_count: notFoundUuids.length,
            not_found_uuids: notFoundUuids,
        });
    }
    catch (error) {
        console.error("Error exporting contacts:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
});
exports.exportContactsCsv = exportContactsCsv;
