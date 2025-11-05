"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const authMiddleware_1 = require("../middleware/authMiddleware");
const contactGroups_controller_1 = require("../controllers/contactGroups.controller");
const router = express_1.default.Router();
router.get("/contact-groups", authMiddleware_1.verifyTokenAndSubscription, contactGroups_controller_1.getContactGroups);
router.post("/contact-groups", authMiddleware_1.verifyTokenAndSubscription, contactGroups_controller_1.createContactGroup);
exports.default = router;
