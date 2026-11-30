import { Router } from "express";
import { AuthController } from "../controllers/AuthController.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/authorizeRole.js";
import { profilePhotoUpload } from "../middlewares/profilePhoto.middleware.js";
import { DemoAccessController } from "../controllers/DemoAccessController.js";
import { demoAccessRateLimit } from "../middlewares/demoAccessRateLimit.middleware.js";

const router = Router();
const controller = new AuthController();
const demoAccessController = new DemoAccessController();

router.post("/demo/session", demoAccessRateLimit, (req, res) =>
  demoAccessController.exchangeCode(req, res)
);

router.post("/login", (req, res) => controller.login(req, res));

router.post("/register", (req, res) => controller.register(req, res));

router.get(
  "/profile",
  authenticateToken,
  (req, res) => controller.profile(req, res)
);

router.post(
  "/profile/photo",
  authenticateToken,
  profilePhotoUpload,
  (req, res) => controller.updatePhoto(req, res)
);

export default router;
