
import { Router } from "express";
import { CensoController } from "../controllers/CensoController.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/authorizeRole.js";

const router = Router();
const controller = new CensoController();

router.post(
  "/",
  authenticateToken,
  authorizeRole("CENSISTA"),
  (req, res) => controller.crear(req, res)
);


router.get(
  "/",
  authenticateToken,
  authorizeRole("ADMINISTRADOR"),
  (req, res) => controller.listar(req, res)
);

export default router;
