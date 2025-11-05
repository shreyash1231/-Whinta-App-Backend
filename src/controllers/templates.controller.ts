import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface AuthRequest extends Request {
  organizationId?: string;
}

// ✅ Utility function to safely handle BigInt conversion
function convertBigIntToString(obj: any): any {
  if (Array.isArray(obj)) return obj.map(convertBigIntToString);
  if (obj && typeof obj === "object" && !(obj instanceof Date)) {
    return Object.fromEntries(
      Object.entries(obj).map(([key, value]) => [
        key,
        typeof value === "bigint" ? value.toString() : convertBigIntToString(value),
      ])
    );
  }
  return obj;
}

// ✅ 1. Get all templates for an organization
export const getTemplates = async (req: AuthRequest, res: Response) => {
  try {
    const organization_id = Number(req.organizationId);

    if (!organization_id) {
      return res.status(400).json({ message: "Organization ID missing" });
    }

    const templates = await prisma.templates.findMany({
      where: { organization_id },
      orderBy: { created_at: "desc" },
    });

    return res.status(200).json({
      success: true,
      count: templates.length,
      data: convertBigIntToString(templates),
    });
  } catch (error) {
    console.error("Error fetching templates:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch templates",
    });
  }
};

// // ✅ 2. Get a single template by UUID (for a specific organization)
// export const getTemplateByUuid = async (req: AuthRequest, res: Response) => {
//   try {
//     const organization_id = Number(req.organizationId);
//     const { uuid } = req.query;

//     if (!organization_id) {
//       return res.status(400).json({ message: "Organization ID missing" });
//     }

//     if (!uuid) {
//       return res.status(400).json({ message: "Template UUID is required" });
//     }

//     const template = await prisma.templates.findFirst({
//       where: {
//         uuid: String(uuid),
//         organization_id,
//       },
//     });

//     if (!template) {
//       return res.status(404).json({
//         success: false,
//         message: "Template not found for this organization",
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       data: convertBigIntToString(template),
//     });
//   } catch (error) {
//     console.error("Error fetching template by UUID:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Failed to fetch template",
//     });
//   }
// };
