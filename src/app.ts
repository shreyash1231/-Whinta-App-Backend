import express, { Request, Response } from "express";
import cors from "cors";
import { PrismaClient } from "../generated/prisma"; // ✅ your Prisma client output path
import usersAuth from "./routes/users.Authroutes"; // ✅ your auth routes
import selectOrganization from "./routes/organizations.routes";
import chatRoutes from "./routes/chats.routes";
import contactRoutes from "./routes/contacts.routes";
import contactGroupsRoutes from "./routes/contactGroups.route";
import templateRoutes from "./routes/templates.routes"
const app = express();
const prisma = new PrismaClient();

// Middlewares
app.use(cors());
app.use(express.json());

// API Routes
app.use("/auth/v1", usersAuth);
app.use("/api/v2",selectOrganization)
app.use("/api/v3", chatRoutes);
app.use("/api/v4", contactRoutes);
app.use("/api/v5", contactGroupsRoutes);
app.use("/api/v6", templateRoutes);
app.get("/", (req: Request, res: Response) => {
  res.status(200).json({ message: "API is running" });
});

// Graceful Prisma disconnect on exit
process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
