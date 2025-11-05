"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const authMiddleware_1 = require("../middleware/authMiddleware");
const templates_controller_1 = require("../controllers/templates.controller");
const router = express_1.default.Router();
// Get all templates for organization
router.get("/templates", authMiddleware_1.verifyTokenAndSubscription, templates_controller_1.getTemplates);
// // Get single template by UUID (query param)
// router.get("/templates/select", verifyTokenAndSubscription, getTemplateByUuid);
exports.default = router;
