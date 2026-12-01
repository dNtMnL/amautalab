import type { Server as SocketIOServer } from 'socket.io';

let ioInstance: SocketIOServer | null = null;

export function bindSocketServer(io: SocketIOServer): void {
  ioInstance = io;
}

export function emitToClassroom(classroomCode: string, eventName: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(classroomCode.toUpperCase()).emit(eventName, payload);
}
