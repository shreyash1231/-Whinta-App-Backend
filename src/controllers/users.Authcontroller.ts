import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import validator from "validator";

const prisma = new PrismaClient();

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!validator.isEmail(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const user = await prisma.users.findFirst({
      where: { email, deleted_at: null },
    });
    if (!user) return res.status(404).json({ message: "User not found" });

    if (!user.password) {
      return res.status(500).json({ message: "User has no password set" });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword)
      return res.status(401).json({ message: "Invalid credentials" });

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) throw new Error("JWT_SECRET not defined");

    const token = jwt.sign(
      { userId: user.id.toString(), role: user.role }, // BigInt -> string
      jwtSecret,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.id.toString(),              // BigInt -> string
        email: user.email,
        role: user.role,
        plan_id: user.plan_id?.toString(),   // optional BigInt
      },
    });
  } catch (error: any) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};
