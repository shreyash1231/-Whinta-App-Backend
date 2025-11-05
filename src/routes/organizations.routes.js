"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authMiddleware_1 = require("../middleware/authMiddleware");
const organizations_controller_1 = require("../controllers/organizations.controller");
const router = (0, express_1.Router)();
// Protect routes with token verification middleware
router.get("/select-organization", authMiddleware_1.verifyToken, organizations_controller_1.getOrganizations);
router.post("/select-organization", authMiddleware_1.verifyToken, organizations_controller_1.selectOrganization);
exports.default = router;
