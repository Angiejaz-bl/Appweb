import { Router } from "express";
import { UsersController } from "../controllers/UsersController.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/authorizeRole.js";

const router = Router();
const controller = new UsersController();
router.use(authenticateToken, authorizeRole("ADMINISTRADOR"));
router.get("/", (req, res) => controller.listar(req, res));
router.post("/", (req, res) => controller.crear(req, res));
router.put("/:id", (req, res) => controller.actualizar(req, res));

export default router;
