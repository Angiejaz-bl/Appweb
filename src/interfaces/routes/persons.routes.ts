import { Router } from "express";
import { PersonsController } from "../controllers/PersonsController.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";
import { personPhotoUpload } from "../middlewares/personPhoto.middleware.js";
import multer from "multer";

const router = Router();
const controller = new PersonsController();

router.use(authenticateToken);
router.get("/", (req, res) => controller.list(req, res));
router.post("/", (req, res, next) => {
  personPhotoUpload(req, res, (error) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ success: false, message: "La fotografía supera el límite de 5 MB", data: null });
    }
    if (error) {
      return res.status(400).json({ success: false, message: error.message, data: null });
    }
    return next();
  });
}, (req, res) => controller.create(req, res));

export default router;
