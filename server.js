require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/auth");
const profileRoutes = require("./routes/profiles");
const technicianRoutes = require("./routes/technicians");
const uploadRoutes = require("./routes/upload");
const userRoutes = require("./routes/users");
const chamadoRoutes = require("./routes/chamados");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use("/api/auth", authRoutes);
app.use("/api/profiles", profileRoutes);
app.use("/api/technicians", technicianRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/users", userRoutes);
app.use("/api/chamados", chamadoRoutes);

app.get("/api/health", (req, res) => res.json({ status: "ok", projeto: "Resgate-Tech" }));

app.listen(PORT, () => {
  console.log(`🟣 Resgate-Tech rodando em http://localhost:${PORT}`);
});
