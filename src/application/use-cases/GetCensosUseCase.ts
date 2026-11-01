
import { CensoRepository } from "../../infrastructure/repositories/CensoRepository.js";

export class GetCensosUseCase {
  private readonly censoRepository = new CensoRepository();

  async execute() {
    return this.censoRepository.listar();
  }
}
