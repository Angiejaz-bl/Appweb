import multer from "multer";

export const personPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const accepted = ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype);
    if (!accepted) {
      callback(new Error("Formato de fotografía no permitido"));
      return;
    }
    callback(null, true);
  },
}).single("foto");
