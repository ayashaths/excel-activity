// Supabase connection, friendly errors and the live classroom channel.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configured = !SUPABASE_URL.includes('YOUR-') && !SUPABASE_ANON_KEY.includes('YOUR-');

export const sb = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'excel-quest-teacher' },
      realtime: { params: { eventsPerSecond: 20 } }
    })
  : null;

const FRIENDLY = {
  INVALID_CODE: 'That room code was not found. Check the code with your teacher.',
  INVALID_NAME: 'Please type your real name (2–40 letters, no symbols).',
  NAME_TAKEN: 'Someone with this name is already playing. If it is you on another device, close it and try again in 20 seconds.',
  ROOM_FULL: 'This classroom is full.',
  NOT_AUTHORIZED: 'You are not allowed to do that.',
  GAME_NOT_ACTIVE: 'The game is not running right now.',
  NOT_CURRENT_MISSION: 'This mission is not open any more.',
  ACTIVITY_LOCKED: 'Your teacher has locked this mission.',
  ALREADY_SUBMITTED: 'You already submitted this mission.',
  ALREADY_STARTED: 'The game has already started.',
  ALREADY_OPEN: 'This activity is already open.',
  NOT_OPEN: 'The activity is not open.',
  LAST_MISSION: 'This is the last mission. Press END GAME to finish.',
  INVALID_ANSWERS: 'Those answers could not be saved.'
};

export class AppError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

export async function rpc(name, params = {}) {
  if (!sb) throw new AppError('NOT_CONFIGURED', 'Supabase is not set up yet. Open js/config.js and add your project URL and key.');
  const { data, error } = await sb.rpc(name, params);
  if (error) {
    const code = Object.keys(FRIENDLY).find(k => (error.message || '').includes(k));
    if (code) throw new AppError(code, FRIENDLY[code]);
    const offline = /fetch|network|Failed/i.test(error.message || '');
    throw new AppError(offline ? 'OFFLINE' : 'ERROR', offline ? 'Connection problem – trying again…' : (error.message || 'Something went wrong.'));
  }
  return data;
}

// Live room channel (Supabase Realtime broadcast).
// Messages are only "wake-up" pings: every screen re-reads the real state from the
// database, so a fake message can never change a score or unlock a mission.
export function joinRoom(code, { onPing, onStatus } = {}) {
  if (!sb) return { send() {}, close() {} };
  const ch = sb.channel(`eq-room-${code}`, { config: { broadcast: { self: false, ack: false } } });
  ch.on('broadcast', { event: 'ping' }, ({ payload }) => onPing && onPing(payload || {}));
  ch.subscribe(status => onStatus && onStatus(status));
  return {
    send(payload) { try { ch.send({ type: 'broadcast', event: 'ping', payload }); } catch { /* polling will catch up */ } },
    close() { try { sb.removeChannel(ch); } catch { /* ignore */ } }
  };
}

export function serverClock(serverNowIso) {
  // difference between server time and this device's clock
  return new Date(serverNowIso).getTime() - Date.now();
}
