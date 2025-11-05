import { Router } from "express";
import { verifyToken } from "../middleware/authMiddleware";
import { getOrganizations, selectOrganization } from "../controllers/organizations.controller";


const router = Router();

// Protect routes with token verification middleware
router.get("/select-organization", verifyToken, getOrganizations);
router.post("/select-organization", verifyToken, selectOrganization);

export default router;
