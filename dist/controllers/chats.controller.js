"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendTemplateMessage = exports.SendwhatsappChat = exports.getContactWithChats = exports.getChatsWithFilters = void 0;
const client_1 = require("@prisma/client");
const axios_1 = __importDefault(require("axios"));
const uuid_1 = require("uuid");
const crypto_1 = require("crypto");
const prisma = new client_1.PrismaClient();
// Helper to convert BigInt to string for JSON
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
const getChatsWithFilters = async (req, res) => {
    try {
        if (!req.organizationId)
            return res.status(400).json({ message: "Missing organizationId" });
        const orgId = Number(req.organizationId);
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const { status, favourite, dateFrom, dateTo, sort, ticket } = req.query;
        // Step 1: Contact filter
        const contactFilter = {
            organization_id: orgId,
            deleted_at: null,
        };
        if (favourite !== undefined) {
            if (favourite === "1" || favourite === "0") {
                contactFilter.is_favorite = Number(favourite);
            }
            else {
                return res.status(400).json({
                    success: false,
                    message: "Invalid favourite value. Must be 1 or 0.",
                });
            }
        }
        // Step 2: Handle ticket filter
        let contactIdsFromTickets = [];
        if (ticket && ticket.toString().toLowerCase() !== "all") {
            const ticketWhere = {};
            const t = ticket.toString().toLowerCase();
            if (t === "open")
                ticketWhere.status = "open";
            else if (t === "closed")
                ticketWhere.status = "closed";
            else if (t === "unassigned")
                ticketWhere.status = "unassigned";
            else
                return res.status(400).json({
                    success: false,
                    message: "Invalid ticket value. Must be open, closed, unassigned, or all.",
                });
            const ticketContacts = await prisma.chat_tickets.findMany({
                where: ticketWhere,
                select: { contact_id: true },
            });
            contactIdsFromTickets = ticketContacts.map((t) => Number(t.contact_id));
            if (contactIdsFromTickets.length === 0) {
                return res.status(200).json({
                    success: true,
                    data: [],
                    message: "No contacts found for this ticket filter",
                });
            }
            if (contactIdsFromTickets) {
                contactFilter.id = { in: contactIdsFromTickets };
            }
        }
        // Step 3: Fetch contacts (filtered by tickets if present)
        const contacts = await prisma.contacts.findMany({
            where: contactFilter,
            skip,
            take: limit,
        });
        // Step 4: For each contact, fetch last chat
        const result = await Promise.all(contacts.map(async (contact) => {
            const chatWhere = {
                contact_id: Number(contact.id),
                deleted_at: null,
            };
            // unread status filter
            if (status?.toString().toLowerCase() === "unread") {
                chatWhere.status = "unread";
            }
            // date filters
            if (dateFrom || dateTo) {
                chatWhere.created_at = {};
                if (dateFrom)
                    chatWhere.created_at.gte = new Date(dateFrom);
                if (dateTo)
                    chatWhere.created_at.lte = new Date(dateTo);
            }
            const lastChat = await prisma.chats.findFirst({
                where: chatWhere,
                orderBy: { created_at: "desc" },
            });
            if (!lastChat)
                return null;
            return { ...contact, last_chat: lastChat };
        }));
        // Step 5: Clean up results
        let filtered = result.filter((item) => item !== null);
        // Step 6: Sorting (newest/oldest)
        const sortType = sort?.toLowerCase();
        if (sortType === "oldest") {
            filtered = filtered.sort((a, b) => new Date(a.last_chat.created_at).getTime() -
                new Date(b.last_chat.created_at).getTime());
        }
        else {
            filtered = filtered.sort((a, b) => new Date(b.last_chat.created_at).getTime() -
                new Date(a.last_chat.created_at).getTime());
        }
        // Step 7: Response
        res.status(200).json(convertBigIntToString({
            success: true,
            page,
            limit,
            totalChats: filtered.length,
            totalPages: Math.ceil(filtered.length / limit),
            ticket: ticket || "all",
            sort: sortType || "newest",
            data: filtered,
        }));
    }
    catch (error) {
        console.error("Error fetching chats with filters:", error);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};
exports.getChatsWithFilters = getChatsWithFilters;
const getContactWithChats = async (req, res) => {
    try {
        const contactId = req.params.contactId;
        const organizationId = req.organizationId;
        if (!contactId)
            return res.status(400).json({ message: "Missing contactId" });
        if (!organizationId)
            return res.status(400).json({ message: "Missing organizationId" });
        // Fetch contact under the same organization
        const contact = await prisma.contacts.findFirst({
            where: {
                id: Number(contactId),
                organization_id: Number(organizationId),
            },
        });
        if (!contact)
            return res
                .status(404)
                .json({ message: "Contact not found for this organization" });
        // Fetch all chats for this contact (no pagination)
        const chats = await prisma.chats.findMany({
            where: {
                contact_id: Number(contactId),
                organization_id: Number(organizationId),
                deleted_at: null,
            },
            orderBy: { created_at: "asc" }, // oldest → newest
        });
        // Return combined result
        res.json(convertBigIntToString({ ...contact, chats }));
    }
    catch (error) {
        console.error("Error fetching contact with chats:", error);
        res
            .status(500)
            .json({ message: "Internal Server Error", error: error.message });
    }
};
exports.getContactWithChats = getContactWithChats;
const SendwhatsappChat = async (req, res) => {
    try {
        const { uuid, messageContent } = req.body;
        const organizationId = req.organizationId;
        // Step 1: Validate input
        if (!uuid || !messageContent) {
            return res.status(400).json({ message: "uuid and messageContent are required" });
        }
        // Step 2: Get contact
        const contact = await prisma.contacts.findUnique({
            where: { uuid },
        });
        if (!contact) {
            return res.status(404).json({ message: "Invalid contact UUID" });
        }
        // Step 3: Get organization + WhatsApp credentials
        const organization = await prisma.organizations.findUnique({
            where: { id: Number(organizationId) },
        });
        if (!organization) {
            return res.status(404).json({ message: "Organization does not exist" });
        }
        // Step 4: Parse organization metadata
        let metadata = {};
        try {
            metadata = JSON.parse(organization.metadata || "{}");
        }
        catch (err) {
            console.error("Failed to parse metadata:", err);
        }
        const whatsapp = metadata?.whatsapp;
        const accessToken = whatsapp?.access_token;
        const phoneNumberId = whatsapp?.phone_number_id;
        if (!accessToken || !phoneNumberId) {
            return res.status(400).json({ message: "Missing WhatsApp credentials in metadata" });
        }
        // Step 5: Prepare WhatsApp API request
        const url = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;
        const headers = {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        };
        const requestData = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: contact.phone,
            type: "text",
            text: {
                preview_url: true,
                body: messageContent,
            },
        };
        // Step 6: Send message via WhatsApp Cloud API
        const response = await axios_1.default.post(url, requestData, { headers });
        const data = response.data;
        if (!data.messages || !data.messages[0]?.id) {
            throw new Error("WhatsApp API did not return a valid message ID");
        }
        // Step 7: Store chat record in `chats` table
        const chat = await prisma.chats.create({
            data: {
                uuid: (0, uuid_1.v4)(),
                organization_id: contact.organization_id,
                wam_id: data.messages[0].id,
                contact_id: Number(contact.id),
                type: "outbound",
                user_id: Number(req.userId),
                metadata: JSON.stringify({
                    text: { body: messageContent },
                    type: "text",
                }),
                status: "delivered",
                is_read: false,
            },
        });
        // Step 8: Store log in `chat_logs` table
        const chatLog = await prisma.chat_logs.create({
            data: {
                contact_id: Number(contact.id),
                entity_type: "chat",
                entity_id: Number(chat.id),
                created_at: new Date(),
            },
        });
        // Step 9: Return success
        return res.status(200).json({
            success: true,
            message: "WhatsApp message sent successfully",
            chat,
            chatLog,
        });
    }
    catch (error) {
        console.error("Error sending WhatsApp message:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to send WhatsApp message",
            error: error.response?.data || error.message,
        });
    }
};
exports.SendwhatsappChat = SendwhatsappChat;
const sendTemplateMessage = async (req, res) => {
    try {
        const organizationId = Number(req.organizationId);
        const { contactUuid, templateContent, userId, campaignId, mediaId } = req.body;
        if (!organizationId) {
            return res.status(400).json({ message: "Organization ID missing" });
        }
        // Step 1: Get organization and WhatsApp credentials
        const organization = await prisma.organizations.findUnique({
            where: { id: organizationId },
        });
        if (!organization) {
            return res.status(404).json({ message: "Organization does not exist" });
        }
        let metadata = {};
        try {
            metadata = JSON.parse(organization.metadata || "{}");
        }
        catch (err) {
            console.error("Failed to parse organization metadata:", err);
        }
        const whatsapp = metadata?.whatsapp;
        const accessToken = whatsapp?.access_token;
        const phoneNumberId = whatsapp?.phone_number_id;
        if (!accessToken || !phoneNumberId) {
            return res
                .status(400)
                .json({ message: "Missing WhatsApp credentials in organization metadata" });
        }
        // Step 2: Find contact by UUID
        const contact = await prisma.contacts.findFirst({
            where: { uuid: contactUuid },
        });
        if (!contact) {
            return res.status(404).json({ message: "Contact not found" });
        }
        // Step 3: Prepare WhatsApp API request
        const url = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;
        const headers = {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        };
        const requestData = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: contact.phone,
            type: "template",
            template: templateContent,
        };
        // Step 4: Send WhatsApp message via Graph API
        const response = await axios_1.default.post(url, requestData, { headers });
        const responseData = response.data;
        const messageId = responseData?.messages?.[0]?.id || null;
        const messageStatus = responseData?.messages?.[0]?.message_status || "sent";
        // Step 5: Fetch campaign metadata (if any)
        let campaignMetadata = null;
        if (campaignId) {
            const campaign = await prisma.campaigns.findUnique({ where: { id: campaignId } });
            if (campaign)
                campaignMetadata = JSON.parse(campaign.metadata || "{}");
        }
        // Step 6: Create Chat record
        const chat = await prisma.chats.create({
            data: {
                uuid: (0, crypto_1.randomUUID)(),
                organization_id: contact.organization_id,
                wam_id: responseData?.messages?.[0]?.id || null, // same as PHP
                contact_id: Number(contact.id),
                type: "outbound",
                user_id: userId || null,
                metadata: JSON.stringify(responseData), // same as json_encode($response)
                status: "delivered",
                created_at: new Date(),
            },
        });
        // Step 7: Create ChatLog record
        const chatLog = await prisma.chat_logs.create({
            data: {
                contact_id: Number(contact.id),
                entity_type: "chat",
                entity_id: Number(chat.id),
                created_at: new Date(),
            },
        });
        // Step 8: Emit event (NewChatEvent)
        // const chatArray = [
        //   {
        //     type: "chat",
        //     value: chatLog, // could expand with relations
        //   },
        // ];
        // NewChatEvent.emit(chatArray, contact.organization_id);
        // // Step 9: Trigger webhook
        // await triggerWebhookEvent("message.sent", { data: responseData }, contact.organization_id);
        // Step 10: Return final response
        return res.status(200).json({
            success: true,
            message: "Template message sent successfully",
            data: {
                chat,
                chatLog,
                whatsappResponse: responseData,
            },
        });
    }
    catch (error) {
        console.error("Error sending WhatsApp template message:", error?.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to send template message",
            error: error?.response?.data || error.message,
        });
    }
};
exports.sendTemplateMessage = sendTemplateMessage;
// export const getLastChatPerContactSorting = async (req: AuthRequest, res: Response) => {
//   try {
//     if (!req.organizationId)
//       return res.status(400).json({ message: "Missing organizationId" });
//     const orgId = Number(req.organizationId);
//     // ✅ Sorting (newest / oldest)
//     const sortType =
//       (req.query.sort as string)?.toLowerCase() === "oldest" ? "asc" : "desc";
//     // ✅ Pagination setup
//     const page = Number(req.query.page) || 1;
//     const limit = Number(req.query.limit) || 10;
//     const skip = (page - 1) * limit;
//     // ✅ Step 1: Fetch contacts (paginated)
//     const contacts = await prisma.contacts.findMany({
//       where: {
//         organization_id: orgId,
//         deleted_at: null,
//       },
//       skip,
//       take: limit,
//     });
//     // ✅ Step 2: Fetch last chat for each contact
//     const lastChats = await Promise.all(
//       contacts.map(async (contact) => {
//         const lastChat = await prisma.chats.findFirst({
//           where: {
//             contact_id: Number(contact.id),
//             deleted_at: null,
//           },
//           orderBy: { created_at: "desc" }, // always get the most recent chat
//         });
//         return lastChat
//           ? { ...contact, last_chat: lastChat }
//           : null; // Skip if no chat
//       })
//     );
//     // ✅ Step 3: Filter out contacts without chats
//     const filtered = lastChats.filter((item) => item !== null) as any[];
//     // ✅ Step 4: Sort by chat date
//     const sorted = filtered.sort((a, b) => {
//       const dateA = new Date(a.last_chat.created_at).getTime();
//       const dateB = new Date(b.last_chat.created_at).getTime();
//       return sortType === "desc" ? dateB - dateA : dateA - dateB;
//     });
//     // ✅ Step 5: Total chats count (only those with a last chat)
//     const totalChats = filtered.length;
//     // ✅ Step 6: Return paginated response
//     res.json(
//       convertBigIntToString({
//         page,
//         limit,
//         totalChats,
//         totalPages: Math.ceil(totalChats / limit),
//         data: sorted,
//       })
//     );
//   } catch (error: any) {
//     console.error("Error fetching last chats:", error);
//     res
//       .status(500)
//       .json({ message: "Internal Server Error", error: error.message });
//   }
// };
// export const getFilterdChatData = async (req: AuthRequest, res: Response) => {
//   try {
//     if (!req.organizationId)
//       return res.status(400).json({ message: "Missing organizationId" });
//     const orgId = Number(req.organizationId);
//     // ✅ Pagination setup
//     const page = Number(req.query.page) || 1;
//     const limit = Number(req.query.limit) || 10;
//     const skip = (page - 1) * limit;
//     // ✅ Filters
//     const { status, favourite, dateFrom, dateTo } = req.query;
//     // ✅ Step 1: Build contact filter (only fields in contacts table)
//     const contactFilter: any = {
//       organization_id: orgId,
//       deleted_at: null,
//     };
//     // Strict check for favourite (1 or 0)
//     if (favourite !== undefined) {
//       if (favourite === "1" || favourite === "0") {
//         contactFilter.favourite = Number(favourite);
//       } else {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid favourite value. Must be 1 or 0.",
//         });
//       }
//     }
//     // ✅ Step 2: Fetch contacts with filters + pagination
//     const contacts = await prisma.contacts.findMany({
//       where: contactFilter,
//       skip,
//       take: limit,
//     });
//     // ✅ Step 3: Fetch last chat for each contact (apply status + date filters here)
//     const lastChats = await Promise.all(
//       contacts.map(async (contact) => {
//         const chatWhere: any = {
//           contact_id: Number(contact.id),
//           deleted_at: null,
//         };
//         // Only allow "unread" status
//         if (status) {
//           if (status === "unread") {
//             chatWhere.status = "unread";
//           } else {
//             return null; // skip if invalid status
//           }
//         }
//         // Optional date range filter
//         if (dateFrom || dateTo) {
//           chatWhere.created_at = {};
//           if (dateFrom) chatWhere.created_at.gte = new Date(dateFrom as string);
//           if (dateTo) chatWhere.created_at.lte = new Date(dateTo as string);
//         }
//         const lastChat = await prisma.chats.findFirst({
//           where: chatWhere,
//           orderBy: { created_at: "desc" },
//         });
//         if (!lastChat) return null;
//         return {
//           ...contact,
//           last_chat: lastChat,
//         };
//       })
//     );
//     // ✅ Step 4: Filter out nulls (contacts without matching chat)
//     const filtered = lastChats.filter((item) => item !== null) as any[];
//     // ✅ Step 5: Return paginated response
//     res.json(
//       convertBigIntToString({
//         page,
//         limit,
//         totalChats: filtered.length,
//         totalPages: Math.ceil(filtered.length / limit),
//         data: filtered,
//       })
//     );
//   } catch (error: any) {
//     console.error("Error fetching last chats:", error);
//     res.status(500).json({
//       message: "Internal Server Error",
//       error: error.message,
//     });
//   }
// };
