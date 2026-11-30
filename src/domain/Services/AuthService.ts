import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { config } from "../../infrastructure/config/config.js";
import { PublicUser, User } from "../entities/User.js";

export class AuthService {
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  generateToken(
    user: Pick<User, "id" | "correo" | "usuario" | "rol">,
    expiresIn: SignOptions["expiresIn"] = config.jwt.expires,
  ): string {
    return jwt.sign(
      {
        id: user.id,
        correo: user.correo,
        usuario: user.usuario,
        rol: user.rol,
      },
      config.jwt.secret,
      {
        expiresIn,
      }
    );
  }

  toPublicUser(user: User): PublicUser {
    const { password, created_at, ...publicUser } = user;
    return publicUser;
  }

  async validateUser(
    user: User,
    password: string
  ): Promise<{ token: string; user: PublicUser } | null> {
    const isValid = await bcrypt.compare(password, user.password);

    if (!isValid) return null;

    return {
      token: this.generateToken(user),
      user: this.toPublicUser(user),
    };
  }
}
