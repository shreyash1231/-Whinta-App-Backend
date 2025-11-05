import express from "express";
import { verifyTokenAndSubscription } from "../middleware/authMiddleware";
import { createContactGroup, getContactGroups } from "../controllers/contactGroups.controller";

const router = express.Router();

router.get("/contact-groups", verifyTokenAndSubscription, getContactGroups);
router.post("/contact-groups", verifyTokenAndSubscription, createContactGroup);
export default router;
