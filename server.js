const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");

const app = express();

// Middleware
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, '.'))); // Serve frontend files from project root

// JWT secret (change in production)
const JWT_SECRET = "replace_this_with_a_strong_secret";

// Database connection
const db = new sqlite3.Database("./database.sqlite", (err) => {
  if (err) {
    console.error("Failed to open DB:", err.message);
    process.exit(1);
  }
  console.log("Connected to SQLite database.");

  // Ensure tables exist
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS entries (
    id TEXT PRIMARY KEY,
    userId INTEGER,
    type TEXT,
    date TEXT,
    title TEXT,
    description TEXT,
    gained TEXT,
    points INTEGER,
    clubName TEXT,
    stamps INTEGER,
    created TEXT,
    FOREIGN KEY(userId) REFERENCES users(id)
  )`);
});

// Auth middleware
function auth(req, res, next) {
  let token = null;
  const authHeader = req.headers.authorization || "";
  const m = authHeader.match(/^Bearer\s+(.+)/i);
  if (m) token = m[1];
  if (!token && req.query && req.query.token) token = req.query.token;

  if (!token) return res.status(401).json({ error: "Missing token" });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.userId;
    req.username = payload.username;
    next();
  } catch (err) {
    console.error("Token verification failed:", err.message);
    return res.status(401).json({ error: "Invalid token" });
  }
}

// Register
app.post("/register", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Missing username or password" });

  try {
    const hashed = await bcrypt.hash(password, 10);
    db.run(
      "INSERT INTO users (username, password) VALUES (?, ?)",
      [username, hashed],
      function (err) {
        if (err) {
          console.error("Register error:", err.message);
          if (err.message.includes("UNIQUE")) return res.status(400).json({ error: "Username already exists" });
          return res.status(500).json({ error: "Server error" });
        }
        const token = jwt.sign({ userId: this.lastID, username }, JWT_SECRET, { expiresIn: "7d" });
        console.log(`User registered: ${username}`);
        res.json({ success: true, token, username });
      }
    );
  } catch (err) {
    console.error("Register catch error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// Login
app.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Missing username or password" });

  db.get("SELECT id, username, password FROM users WHERE username = ?", [username], async (err, row) => {
    if (err) {
      console.error("Login DB error:", err.message);
      return res.status(500).json({ error: "Server error" });
    }
    if (!row) return res.status(400).json({ error: "Invalid credentials" });

    const match = await bcrypt.compare(password, row.password).catch((e) => {
      console.error("Bcrypt error:", e.message);
      return false;
    });
    if (!match) return res.status(400).json({ error: "Invalid credentials" });

    const token = jwt.sign({ userId: row.id, username: row.username }, JWT_SECRET, { expiresIn: "7d" });
    console.log(`User logged in: ${username}`);
    res.json({ success: true, token, username: row.username });
  });
});

// Get entries for logged-in user
app.get("/entries", auth, (req, res) => {
  console.log(`Fetching entries for userId: ${req.userId}`);
  db.all("SELECT * FROM entries WHERE userId = ? ORDER BY created DESC", [req.userId], (err, rows) => {
    if (err) {
      console.error("Get entries error:", err.message);
      return res.status(500).json({ error: "Server error" });
    }
    res.json(rows || []);
  });
});

// Create or update entry
app.post("/entries", auth, (req, res) => {
  const e = req.body;
  if (!e || !e.id) return res.status(400).json({ error: "Missing entry id" });

  const params = [
    e.id,
    req.userId,
    e.type || "",
    e.date || "",
    e.title || "",
    e.description || "",
    e.gained || "",
    Number(e.points) || 0,
    e.clubName || "",
    Number(e.stamps) || 0,
    e.created || new Date().toISOString(),
  ];

  console.log(`Saving entry for userId: ${req.userId}, entryId: ${e.id}`);
  db.run(
    `INSERT INTO entries (id,userId,type,date,title,description,gained,points,clubName,stamps,created)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET
       type=excluded.type,
       date=excluded.date,
       title=excluded.title,
       description=excluded.description,
       gained=excluded.gained,
       points=excluded.points,
       clubName=excluded.clubName,
       stamps=excluded.stamps,
       created=excluded.created`,
    params,
    function (err) {
      if (err) {
        console.error("Save entry error:", err.message);
        return res.status(500).json({ error: "Server error" });
      }
      res.json({ success: true });
    }
  );
});

// Delete entry
app.delete("/entries/:id", auth, (req, res) => {
  const id = req.params.id;
  console.log(`Deleting entry ${id} for userId: ${req.userId}`);
  db.run("DELETE FROM entries WHERE id = ? AND userId = ?", [id, req.userId], function (err) {
    if (err) {
      console.error("Delete entry error:", err.message);
      return res.status(500).json({ error: "Server error" });
    }
    res.json({ success: true });
  });
});

// Export PDF
app.get("/export/pdf", auth, (req, res) => {
  db.all(
    "SELECT date,type,title,description,gained,points FROM entries WHERE userId = ? ORDER BY created DESC",
    [req.userId],
    (err, rows) => {
      if (err) {
        console.error("PDF export DB error:", err.message);
        return res.status(500).json({ error: "Server error" });
      }

      try {
        const doc = new PDFDocument({ margin: 50 });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="entries_${req.username || req.userId}.pdf"`);
        doc.pipe(res);

        doc.fontSize(20).text("Student Development Tracker", { align: "center" });
        doc.moveDown(0.5);
        doc.fontSize(12).text(`Generated for ${req.username || req.userId} on ${new Date().toLocaleDateString()}`, {
          align: "center",
        });
        doc.moveDown(2);

        if (!rows || !rows.length) {
          doc.fontSize(12).text("No entries found.", { align: "center" });
          doc.end();
          return;
        }

        const cols = ["Date", "Type", "Title", "Description", "Gained", "Points"];
        const fractions = [0.15, 0.15, 0.2, 0.3, 0.15, 0.05];
        const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
        let colWidths = fractions.map((f) => Math.floor(usableWidth * f));
        colWidths[colWidths.length - 1] += usableWidth - colWidths.reduce((a, b) => a + b, 0);

        const xPositions = [];
        for (let i = 0; i < colWidths.length; i++) {
          xPositions.push(i === 0 ? doc.page.margins.left : xPositions[i - 1] + colWidths[i - 1]);
        }

        const renderHeader = () => {
          doc.font("Helvetica-Bold").fontSize(9).fillColor("#444");
          const headerY = doc.y;
          cols.forEach((c, i) => {
            doc.text(c, xPositions[i], headerY, { width: colWidths[i], align: "left" });
          });
          doc.moveDown(0.6);
          doc.font("Helvetica").fontSize(9).fillColor("#000");
        };

        renderHeader();
        let y = doc.y;
        const linePadding = 6;

        doc.font("Helvetica").fontSize(9);

        for (const r of rows) {
          const values = [
            r.date || "",
            r.type || "",
            r.title || "",
            r.description || "",
            r.gained || "",
            String(r.points || ""),
          ];

          const heights = values.map((val, i) =>
            Math.max(
              doc.heightOfString(String(val || ""), {
                width: colWidths[i],
                align: "left",
              }),
              12
            )
          );
          const rowHeight = Math.max(...heights) + linePadding;

          if (y + rowHeight > doc.page.height - doc.page.margins.bottom) {
            doc.addPage();
            doc.moveDown(0.2);
            renderHeader();
            y = doc.y;
          }

          values.forEach((val, i) => {
            const safeText = String(val || "").replace(/\r\n/g, " ");
            doc.text(safeText, xPositions[i], y, { width: colWidths[i], align: "left" });
          });

          y += rowHeight;
          doc.y = y;
        }

        doc.end();
      } catch (e) {
        console.error("PDF generation error:", e.message);
        res.status(500).json({ error: "Failed to generate PDF" });
      }
    }
  );
});

// Export Excel
app.get("/export/excel", auth, async (req, res) => {
  db.all(
    "SELECT date,type,title,description,gained,points,clubName,stamps FROM entries WHERE userId = ? ORDER BY created DESC",
    [req.userId],
    async (err, rows) => {
      if (err) {
        console.error("Excel export DB error:", err.message);
        return res.status(500).json({ error: "Server error" });
      }

      try {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Entries");

        sheet.columns = [
          { header: "Date", key: "date", width: 15 },
          { header: "Type", key: "type", width: 20 },
          { header: "Title", key: "title", width: 30 },
          { header: "Description", key: "description", width: 50 },
          { header: "Gained", key: "gained", width: 20 },
          { header: "Points", key: "points", width: 10 },
          { header: "Club", key: "clubName", width: 25 },
          { header: "Stamps", key: "stamps", width: 10 },
        ];

        if (rows && rows.length) {
          rows.forEach((r) => {
            sheet.addRow([
              r.date || "",
              r.type || "",
              r.title || "",
              r.description || "",
              r.gained || "",
              r.points || 0,
              r.clubName || "",
              r.stamps || 0,
            ]);
          });
        }

        sheet.getColumn(4).alignment = { wrapText: true };

        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="entries_${req.username || req.userId}.xlsx"`);
        await workbook.xlsx.write(res);
        res.end();
      } catch (e) {
        console.error("Excel generation error:", e.message);
        res.status(500).json({ error: "Failed to generate Excel file" });
      }
    }
  );
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://127.0.0.1:${PORT}`));