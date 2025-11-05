import express from "express";
import { verifyTokenAndSubscription } from "../middleware/authMiddleware";
import {getContactWithChats , getChatsWithFilters, SendwhatsappChat, sendTemplateMessage} from "../controllers/chats.controller";


const router = express.Router();

router.get("/chats", verifyTokenAndSubscription, getChatsWithFilters);
router.get("/chats/:contactId", verifyTokenAndSubscription,getContactWithChats);
router.post("/send-message", verifyTokenAndSubscription,SendwhatsappChat);
router.post("/send-template", verifyTokenAndSubscription,sendTemplateMessage);
// router.get("/last-chat", verifyTokenAndSubscription,  getLastChatPerContactSorting);
export default router;
