"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const users_Authcontroller_1 = require("../controllers/users.Authcontroller");
const router = (0, express_1.Router)();
router.post("/login", users_Authcontroller_1.login);
exports.default = router;
