"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const authMiddleware_1 = require("../middleware/authMiddleware");
const chats_controller_1 = require("../controllers/chats.controller");
const router = express_1.default.Router();
router.get("/chats", authMiddleware_1.verifyTokenAndSubscription, chats_controller_1.getChatsWithFilters);
router.get("/chats/:contactId", authMiddleware_1.verifyTokenAndSubscription, chats_controller_1.getContactWithChats);
router.post("/send-message", authMiddleware_1.verifyTokenAndSubscription, chats_controller_1.SendwhatsappChat);
router.post("/send-template", authMiddleware_1.verifyTokenAndSubscription, chats_controller_1.sendTemplateMessage);
// router.get("/last-chat", verifyTokenAndSubscription,  getLastChatPerContactSorting);
exports.default = router;
