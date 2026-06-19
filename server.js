const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

let devices = {};

io.on("connection", (socket) => {
  console.log("Nueva conexión:", socket.id);

  // El móvil se anuncia al servidor
  socket.on("register-device", (data) => {
    devices[data.id] = {
      socketId: socket.id,
      id: data.id,
      model: data.model,
      type: data.type
    };
    console.log(`Dispositivo registrado: ${data.model} (${data.type}) con ID: ${data.id}`);
    io.emit("update-list", Object.values(devices)); // Avisa a todos los Admin
  });

  // Orden de borrado remoto desde Admin
  socket.on("kill-device", (targetId) => {
    const device = devices[targetId];
    if (device) {
      console.log(`Enviando orden de muerte a: ${targetId}`);
      io.to(device.socketId).emit("kill-device");
    }
  });

  // Señalización WebRTC (Oferta/Respuesta/ICE)
  socket.on("offer", (data) => {
    const target = Object.values(devices).find(d => d.id === data.targetId);
    if (target) io.to(target.socketId).emit("offer", { sdp: data.sdp, from: data.from });
  });

  socket.on("answer", (data) => {
    const target = Object.values(devices).find(d => d.id === data.targetId);
    if (target) io.to(target.socketId).emit("answer", { sdp: data.sdp });
  });

  socket.on("ice-candidate", (data) => {
    const target = Object.values(devices).find(d => d.id === data.targetId);
    if (target) io.to(target.socketId).emit("ice-candidate", { candidate: data.candidate });
  });

  socket.on("disconnect", () => {
    for (const id in devices) {
      if (devices[id].socketId === socket.id) {
        console.log("Dispositivo desconectado:", devices[id].model);
        delete devices[id];
        break;
      }
    }
    io.emit("update-list", Object.values(devices));
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Servidor de señalización corriendo en el puerto ${PORT}`);
});
