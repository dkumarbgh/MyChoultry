require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");

const authRoutes = require("./routes/auth");
const hallRoutes = require("./routes/halls");
const bookingRoutes = require("./routes/bookings");
const userRoutes = require("./routes/users");
const auditRoutes = require("./routes/audit");
const reportRoutes = require("./routes/reports");

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/halls", hallRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/users", userRoutes);
app.use("/api/audit-log", auditRoutes);
app.use("/api/reports", reportRoutes);

// Serve the built frontend (npm run build in the frontend workspace) so the
// whole app can run as a single process on a single port. In split dev mode
// (npm run dev at the root) the frontend runs its own Vite server instead,
// and these just won't find anything to serve — harmless either way.
const frontendDist = path.join(__dirname, "..", "..", "frontend", "dist");
const frontendIndex = path.join(frontendDist, "index.html");
app.use(express.static(frontendDist));
app.get(/^(?!\/api).*/, (req, res) => {
  if (fs.existsSync(frontendIndex)) {
    res.sendFile(frontendIndex);
  } else {
    res
      .status(200)
      .send("Frontend not built yet. From the project root, run: npm run build — then reload this page.");
  }
});

// Fallback error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Choultry app listening on http://localhost:${PORT}`));
