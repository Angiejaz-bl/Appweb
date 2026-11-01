import { PublicUser, UserId } from "../../domain/entities/User.js";
import { UserRepository } from "../../infrastructure/repositories/UserRepository.js";
import { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import { ApiResult, errorResponse, successResponse } from "../../interfaces/responses/ApiResponse.js";

export class GetProfileUseCase {
  private userRepo = new UserRepository();
  private livenessRepo = new FaceLivenessRepository();

  async execute(userId: UserId): Promise<ApiResult<PublicUser>> {
    const user = await this.userRepo.findPublicById(userId);
    if (!user) return errorResponse("Usuario no encontrado", 404);

    const rostroVinculado = await this.livenessRepo.hasSucceededVerification(userId);

    return successResponse("Perfil obtenido exitosamente", {
      ...user,
      rostroVinculado,
    });
  }
}
