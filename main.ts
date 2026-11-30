
import express from "express";
import cors from "cors";
import authRoutes from "./src/interfaces/routes/auth.routes.js";
import censoRoutes from "./src/interfaces/routes/censo.routes.js";
import usersRoutes from "./src/interfaces/routes/users.routes.js";
import livenessRoutes from "./src/interfaces/routes/liveness.routes.js";
import personsRoutes from "./src/interfaces/routes/persons.routes.js";
import { config } from "./src/infrastructure/config/config.js";

const app = express();

const defaultAllowedOrigins = "http://localhost:4200,http://localhost:8100,http://localhost,capacitor://localhost,ionic://localhost"
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const configuredOrigins = process.env.CORS_ORIGINS;
const allowedOrigins = new Set(
  (configuredOrigins === undefined ? defaultAllowedOrigins : configuredOrigins.split(","))
    .map((origin) => origin.trim())
    .filter(Boolean),
);
allowedOrigins.add("https://localhost");

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({ success: false, message: "Origen no permitido por CORS" });
  }
  return next();
});

app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 204,
}));
app.use(express.json());

app.use("/api", authRoutes);
app.use("/api/censos", censoRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/liveness", livenessRoutes);
app.use("/api/personas", personsRoutes);

app.listen(config.server.port, () => {
  console.log(`Servidor corriendo en puerto ${config.server.port}`);
});
