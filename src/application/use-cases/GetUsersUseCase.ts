import { UserRepository } from "../../infrastructure/repositories/UserRepository.js";
import { ApiResult, successResponse } from "../../interfaces/responses/ApiResponse.js";
import { PublicUser } from "../../domain/entities/User.js";

export class GetUsersUseCase {
  constructor(private readonly userRepo = new UserRepository()) {}

  async execute(): Promise<ApiResult<PublicUser[]>> {
    return successResponse("Usuarios obtenidos exitosamente", await this.userRepo.list());
  }
}
