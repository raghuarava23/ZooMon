import { Server } from 'socket.io';

let io;

export const initSocket = (server) => {
  io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  io.on('connection', (socket) => {
    // console.log(`[Socket] Client connected: ${socket.id}`);

    // Join specific rooms for targeted telemetry
    socket.on('subscribe_enclosure', (enclosureId) => {
      socket.join(`enclosure_${enclosureId}`);
    });

    socket.on('subscribe_animal', (animalId) => {
      socket.join(`animal_${animalId}`);
    });

    socket.on('disconnect', () => {
      // console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) throw new Error('Socket.io not initialized!');
  return io;
};
