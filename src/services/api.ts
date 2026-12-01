import { io, type Socket } from 'socket.io-client';
import type {
  ClassroomAnalyticsReport,
  ClassroomInfo,
  ClassroomSessionStatus,
  CourseAreaId,
  CourseModuleDescriptor,
  PlayableModuleId,
  StealthTelemetryEvent,
  StudentSession,
  TeacherProfile,
} from '../types/domain';

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({ ok: false, error: 'Respuesta inválida del servidor SOA.' }));
  if (!res.ok) {
    throw new Error(data?.error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchHealth(): Promise<{ ok: boolean; services: { code: string; name: string; prefix: string }[] }> {
  return apiJson('/api/v1/health');
}

export async function fetchCurriculumModules(): Promise<CourseModuleDescriptor[]> {
  const data = await apiJson<{ ok: boolean; modules: CourseModuleDescriptor[] }>('/api/v1/curriculum/modules');
  return data.modules;
}

export async function joinClassroomAsStudent(classroomCode: string, studentAlias: string): Promise<StudentSession> {
  const data = await apiJson<{ ok: boolean; session: StudentSession }>('/api/v1/auth/student/join', {
    method: 'POST',
    body: JSON.stringify({ classroomCode, studentAlias }),
  });
  return data.session;
}

export async function loginTeacher(
  email: string,
  password: string
): Promise<{ token: string; teacher: TeacherProfile }> {
  const data = await apiJson<{ ok: boolean; token: string; teacher: TeacherProfile }>('/api/v1/auth/teacher/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return { token: data.token, teacher: data.teacher };
}

export async function fetchTeacherProfile(token: string): Promise<TeacherProfile> {
  const data = await apiJson<{ ok: boolean; teacher: TeacherProfile }>('/api/v1/auth/teacher/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.teacher;
}

export async function fetchClassrooms(): Promise<ClassroomInfo[]> {
  const data = await apiJson<{ ok: boolean; classrooms: ClassroomInfo[] }>('/api/v1/classrooms');
  return data.classrooms;
}

export async function createClassroom(
  token: string,
  payload: { classroomCode?: string; gradeSection: string; activeModule?: CourseAreaId }
): Promise<ClassroomInfo> {
  const data = await apiJson<{ ok: boolean; classroom: ClassroomInfo }>('/api/v1/classrooms', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  return data.classroom;
}

export async function updateClassroom(
  token: string,
  code: string,
  payload: { sessionStatus?: ClassroomSessionStatus; activeModule?: CourseAreaId; gradeSection?: string }
): Promise<ClassroomInfo> {
  const data = await apiJson<{ ok: boolean; classroom: ClassroomInfo }>(`/api/v1/classrooms/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  return data.classroom;
}

export async function sendStealthTelemetry(
  event: Omit<StealthTelemetryEvent, 'id' | 'createdAt' | 'masteryDelta'> & { masteryDelta?: number }
): Promise<StealthTelemetryEvent | null> {
  try {
    const data = await apiJson<{ ok: boolean; event: StealthTelemetryEvent }>('/api/v1/telemetry/events', {
      method: 'POST',
      body: JSON.stringify(event),
    });
    return data.event;
  } catch {
    return null;
  }
}

export async function fetchClassroomAnalytics(
  classroomCode: string,
  moduleId: PlayableModuleId = 'CIENCIAS'
): Promise<ClassroomAnalyticsReport> {
  const data = await apiJson<{ ok: boolean; report: ClassroomAnalyticsReport }>(
    `/api/v1/analytics/classroom/${encodeURIComponent(classroomCode)}?moduleId=${moduleId}`
  );
  return data.report;
}

export async function seedDemoCohort(
  classroomCode: string,
  moduleId: PlayableModuleId = 'CIENCIAS'
): Promise<ClassroomAnalyticsReport> {
  const data = await apiJson<{ ok: boolean; report: ClassroomAnalyticsReport }>(
    `/api/v1/analytics/classroom/${encodeURIComponent(classroomCode)}/demo-seed?moduleId=${moduleId}`,
    { method: 'POST' }
  );
  return data.report;
}

export async function clearDemoCohort(
  classroomCode: string,
  moduleId: PlayableModuleId = 'CIENCIAS'
): Promise<ClassroomAnalyticsReport> {
  const data = await apiJson<{ ok: boolean; report: ClassroomAnalyticsReport }>(
    `/api/v1/analytics/classroom/${encodeURIComponent(classroomCode)}/demo-seed?moduleId=${moduleId}`,
    { method: 'DELETE' }
  );
  return data.report;
}

export function getAnalyticsCsvUrl(classroomCode: string, moduleId: PlayableModuleId = 'CIENCIAS'): string {
  return `/api/v1/analytics/classroom/${encodeURIComponent(classroomCode)}/export.csv?moduleId=${moduleId}`;
}

export function createClassroomSocket(): Socket {
  return io({
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 10,
  });
}
