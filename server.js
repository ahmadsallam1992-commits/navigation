// server.js
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";

const app = express();
const server = createServer(app);

// ✅ Configure Socket.IO with CORS
const io = new Server(server, {
  cors: {
    origin: "*", // you can restrict this later to your frontend URL
  },
});

// ✅ Use Render's provided port (fallback to 4000 locally)
const PORT = process.env.PORT || 4000;
const __dirname = path.resolve();

// Serve static files (for HTML/CSS/JS if you have any inside public/)
app.use(express.static(path.join(__dirname, "public")));

// ✅ Static list of Dallah pages (update as needed)
app.get("/pages", (req, res) => {
  const pages = [
    "index.html",
    "mainInfo.html",
    "payment.html",
    "requestInfo.html",
    "cardPass.html",
    "otp.html",
    "nafadRegister.html",
    "moveTonafad.html",
    "mobileNumberCode.html",
    "mobileNum.html",
    "callrequest.html",
  ];
  res.json(pages);
});

// ================= SOCKET.IO =================
let users = {}; // socketId -> { username, socketId, currentPage, role }

io.on("connection", (socket) => {
  console.log("🔌 New client connected:", socket.id);

  // Detect role + username from query params
  const role = socket.handshake.query.role || "user";
  const username =
    socket.handshake.query.name || (role === "admin" ? "Admin" : "Guest");

  users[socket.id] = {
    socketId: socket.id,
    username,
    role, // "admin" or "user"
    currentPage: "index.html",
  };

  // Function to update all dashboards
  const broadcastUserList = () => {
    const admins = Object.values(users).filter((u) => u.role === "admin");
    admins.forEach((admin) => {
      io.to(admin.socketId).emit("userList", users); // send object
      io.to(admin.socketId).emit("onlineCount", Object.keys(users).length);
    });
  };

  broadcastUserList();

  // ✅ Handle page updates from users
  socket.on("pageUpdate", (page) => {
    if (users[socket.id]) {
      users[socket.id].currentPage = page;
      broadcastUserList();
      console.log(
        `📄 ${users[socket.id].username} (${socket.id}) is on ${page}`
      );
    }
  });

  // ✅ Handle moveUser requests (admins only)
  socket.on("moveUser", ({ socketId, page }) => {
    if (users[socket.id]?.role !== "admin") {
      console.log(`⚠️ Non-admin ${socket.id} tried to move a user`);
      return;
    }
    if (users[socketId]) {
      users[socketId].currentPage = page;
      io.to(socketId).emit("navigate", page); // tell that user to navigate
      broadcastUserList();
      console.log(`➡️ Admin moved ${socketId} to ${page}`);
    }
  });

  // On disconnect
  socket.on("disconnect", () => {
    console.log("❌ Client disconnected:", socket.id);
    delete users[socket.id];
    broadcastUserList();
  });
});

// =============================================

server.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
