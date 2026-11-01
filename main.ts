
import express from "express";
import authRoutes from "./src/interfaces/routes/auth.routes.js";
import censoRoutes from "./src/interfaces/routes/censo.routes.js";
import usersRoutes from "./src/interfaces/routes/users.routes.js";
import livenessRoutes from "./src/interfaces/routes/liveness.routes.js";
import { config } from "./src/infrastructure/config/config.js";

const app = express();

app.use(express.json());

app.use("/api", authRoutes);
app.use("/api/censos", censoRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/liveness", livenessRoutes);

app.listen(config.server.port, () => {
  console.log(`Servidor corriendo en puerto ${config.server.port}`);
});
