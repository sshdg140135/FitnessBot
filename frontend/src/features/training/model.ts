import { apiClient } from '../../shared/api/client';
export type Definition = {
  name: string;
  alias: string;
  muscle: string;
  secondary: string[];
  gear: string;
  rule: string;
  note: string;
};
export type Exercise = Definition & { id: string; builtin: boolean };
export type Row = {
  kg: number | null;
  reps: number | null;
  done: boolean;
  feeling: string;
  at: string | null;
};
export type Item = {
  id: string;
  exercise: Exercise;
  sets: Row[];
  stats: { done: number; total: number; reps: number; volume: number | null };
};
export type Workout = {
  id: string;
  name: string;
  part: string;
  day: string;
  note: string;
  feeling: string;
  kind: 'template' | 'workout';
  state: 'draft' | 'ready' | 'active' | 'ended';
  start: string | null;
  end: string | null;
  started_by: string;
  used: string | null;
  review: boolean;
  items: Item[];
};
export type Receipt = {
  id: string;
  version: number;
  update?: Pick<Data, 'locked' | 'recent' | 'today' | 'now'> & {
    workout: Workout;
  };
};
export type Data = {
  version: number;
  today: string;
  now: string;
  exercises: Exercise[];
  muscles: Record<string, string>;
  gear: string[];
  favorites: string[];
  locked: string[];
  recent: string[];
  workouts: Workout[];
  ack: Receipt | null;
};
export type History = {
  history: { id: string; day: string; name: string; sets: Row[] }[];
  more: boolean;
};
export type Fields = Record<string, unknown>;
export type Save = (fields: Fields, onSaved?: (id: string) => void) => void;
export const states = {
  draft: '草稿',
  ready: '待训练',
  active: '训练中',
  ended: '已结束',
};
export const weighted = (e: Definition) => !['仅次数', '体重'].includes(e.rule);
export function summary(items: Item[]) {
  const done = items.reduce((v, i) => v + i.stats.done, 0);
  const total = items.reduce((v, i) => v + i.stats.total, 0);
  const volumes = items.flatMap((i) =>
    i.stats.volume === null ? [] : [i.stats.volume],
  );
  const volume = volumes.length
    ? Number(volumes.reduce((v, n) => v + n, 0).toFixed(6)).toLocaleString(
        'zh-CN',
        { maximumFractionDigits: 6 },
      ) + ' kg'
    : '—';
  return { done, total, volume };
}
export function view(day = '', target = '', receipt = '') {
  const query = new URLSearchParams();
  if (day) query.set('day', day);
  if (target) query.set('target', target);
  if (receipt) query.set('receipt', receipt);
  return apiClient.get('/v1/training?' + query, (raw): Data => {
    const v = raw as Data;
    if (
      !Number.isInteger(v.version) ||
      !Array.isArray(v.exercises) ||
      !Array.isArray(v.workouts) ||
      !v.today
    )
      throw Error();
    return v;
  });
}
export function commit(fields: Fields) {
  return apiClient.post('/v1/training', fields, (raw): Receipt => {
    const v = raw as Receipt;
    if (!Number.isInteger(v.version) || typeof v.id !== 'string') throw Error();
    return v;
  });
}
export function localTime(value: string | null, zone: string) {
  if (!value) return '';
  const offset = Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4));
  return new Date(
    Date.parse(value) + (zone[0] === '-' ? -1 : 1) * offset * 60000,
  )
    .toISOString()
    .slice(0, 16);
}
