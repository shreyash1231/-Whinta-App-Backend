"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const prisma_1 = require("../generated/prisma"); // ✅ your Prisma client output path
const users_Authroutes_1 = __importDefault(require("./routes/users.Authroutes")); // ✅ your auth routes
const organizations_routes_1 = __importDefault(require("./routes/organizations.routes"));
const chats_routes_1 = __importDefault(require("./routes/chats.routes"));
const contacts_routes_1 = __importDefault(require("./routes/contacts.routes"));
const contactGroups_route_1 = __importDefault(require("./routes/contactGroups.route"));
const templates_routes_1 = __importDefault(require("./routes/templates.routes"));
const app = (0, express_1.default)();
const prisma = new prisma_1.PrismaClient();
// Middlewares
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// API Routes
app.use("/auth/v1", users_Authroutes_1.default);
app.use("/api/v2", organizations_routes_1.default);
app.use("/api/v3", chats_routes_1.default);
app.use("/api/v4", contacts_routes_1.default);
app.use("/api/v5", contactGroups_route_1.default);
app.use("/api/v6", templates_routes_1.default);
app.get("/", (req, res) => {
    res.status(200).json({ message: "API is running" });
});
// Graceful Prisma disconnect on exit
process.on("SIGINT", () => __awaiter(void 0, void 0, void 0, function* () {
    yield prisma.$disconnect();
    process.exit(0);
}));
// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
