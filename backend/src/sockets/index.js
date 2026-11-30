import jwt from 'jsonwebtoken';
export function configureSockets(io) {
  io.use((socket, next) => {
    try {
      const user = jwt.verify(
        socket.handshake.auth?.token,
        process.env.JWT_ACCESS_SECRET || 'dev-access-secret',
      );
      if (
        !user?.id ||
        !user.organizationId ||
        !['Admin', 'Agent', 'Customer'].includes(user.role)
      ) {
        return next(new Error('Unauthorized'));
      }
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', (socket) =>
    socket.join(`org:${socket.user.organizationId}`),
  );
}
