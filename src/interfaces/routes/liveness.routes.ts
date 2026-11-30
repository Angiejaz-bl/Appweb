import { Router } from "express";
import { FaceLivenessController } from "../controllers/FaceLivenessController.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";

const router = Router();
const controller = new FaceLivenessController();

router.use(authenticateToken);
router.post("/session", (req, res) => controller.start(req, res));
router.post("/credentials", (req, res) => controller.credentials(req, res));
router.post("/result", (req, res) => controller.result(req, res));

export default router;
