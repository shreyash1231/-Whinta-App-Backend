import { Response } from "express";
import { PrismaClient } from "@prisma/client";
import { AuthRequest } from "../middleware/authMiddleware";
import jwt from "jsonwebtoken";
const prisma = new PrismaClient();

// GET /select-organization
export const getOrganizations = async (req: AuthRequest, res: Response) => {
  try {
    const userId = BigInt(req.userId!);

    // Get all teams for the user, include the organization
    const teams = await prisma.teams.findMany({
      where: { user_id: userId, deleted_at: null },
      include: { organizations: true },
    });

    // Map to only include organization info and convert BigInt to string
    const organizations = teams.map(team => ({
      id: team.organizations.id.toString(),
      uuid: team.organizations.uuid,
      name: team.organizations.name,
      address: team.organizations.address,
      created_by: team.organizations.created_by.toString(),
    }));

    res.status(200).json({ organizations });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


export const selectOrganization = async (req: AuthRequest, res: Response) => {
  try {
    const { uuid } = req.body;
    const userId = req.userId!;
    const role = req.role!;

    // Find organization by UUID
    const organization = await prisma.organizations.findFirst({
      where: { uuid, deleted_at: null },
    });

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    // Generate JWT token including organization
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET not defined");

    const token = jwt.sign(
      {
        userId,
        role,
        organizationId: organization.id.toString(), // BigInt -> string
        organizationUuid: organization.uuid,
      },
      secret,
      { expiresIn: "1d" }
    );

    res.status(200).json({
      message: "Organization selected",
      token,
      organization: {
        id: organization.id.toString(),
        uuid: organization.uuid,
        name: organization.name,
      },
    });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

