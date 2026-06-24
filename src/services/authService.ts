import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { UnauthorizedError } from "../lib/errors.js";
import { signAuthToken } from "../lib/jwt.js";
import type { LoginInput } from "../schemas/auth.schema.js";

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw new UnauthorizedError("Credenciais inválidas");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw new UnauthorizedError("Credenciais inválidas");
  }

  const token = signAuthToken({ sub: user.id, email: user.email, role: user.role });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}
