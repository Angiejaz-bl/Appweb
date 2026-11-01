import { UserRepository } from "../../infrastructure/repositories/UserRepository.js";
import { AuthService } from "../../domain/Services/AuthService.js";
import { ApiResult, errorResponse, successResponse } from "../../interfaces/responses/ApiResponse.js";
import { PublicUser } from "../../domain/entities/User.js";
import { LoginRequestDTO } from "../../interfaces/dtos/LoginRequestDTO.js";

export class LoginUserUseCase {
  constructor(
    private readonly userRepo = new UserRepository(),
    private readonly authService = new AuthService(),
  ) {}

  async execute(input: LoginRequestDTO): Promise<ApiResult<{ token: string; user: PublicUser }>> {
    if (!input?.usuario?.trim() || !input.password) return errorResponse("Usuario y password son obligatorios", 400);

    const user = await this.userRepo.findByUsuario(input.usuario.trim().toLowerCase());
    if (!user) return errorResponse("Credenciales incorrectas", 401);

    const result = await this.authService.validateUser(user, input.password);
    if (!result) return errorResponse("Credenciales incorrectas", 401);
    if (user.estado === "INACTIVA") return errorResponse("La cuenta está inactiva", 403);

    const ultimoAcceso = await this.userRepo.updateLastAccess(user.id);
    result.user.ultimoAcceso = ultimoAcceso;

    return successResponse("Login exitoso", result);
  }
}
