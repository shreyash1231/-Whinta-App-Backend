import express from "express";
import { verifyTokenAndSubscription } from "../middleware/authMiddleware";
import { getTemplates } from "../controllers/templates.controller";


const router = express.Router();

// Get all templates for organization
router.get("/templates", verifyTokenAndSubscription, getTemplates);

// // Get single template by UUID (query param)
// router.get("/templates/select", verifyTokenAndSubscription, getTemplateByUuid);

export default router;
