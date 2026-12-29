import { apiClient } from '../../shared/api/client';

export interface HealthResponse {
  status: 'ok';
  service: 'fitnessbot-api';
}

export function decodeHealth(value: unknown): HealthResponse {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('status' in value) ||
    !('service' in value) ||
    value.status !== 'ok' ||
    value.service !== 'fitnessbot-api'
  )
    throw new Error('Invalid health response.');
  return { status: 'ok', service: 'fitnessbot-api' };
}

export function getHealth(signal?: AbortSignal) {
  return apiClient.get('/health', decodeHealth, signal);
}
