import { PLAYER_COLORS } from './palette.js';
import { t } from './i18n.js';

export const deviceLabel = (id) => (id.startsWith('gp') ? t('device.gp', { n: Number(id.slice(2)) + 1 }) : t(`device.${id}`));

/** Who is playing, and the save: { progress } under one key. */
export class Roster {
  constructor(storeKey, maxPlayers = 1) {
    this.storeKey = storeKey;
    this.maxPlayers = maxPlayers;
    this.players = [];
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(storeKey)); } catch { /* nothing readable: a new save */ }
    this.progress = saved?.progress && typeof saved.progress === 'object' ? saved.progress : {};
  }

  save() {
    try { localStorage.setItem(this.storeKey, JSON.stringify({ v: 1, progress: this.progress })); } catch { /* storage unavailable: this visit only */ }
  }

  has(deviceId) { return this.players.some((p) => p.deviceId === deviceId); }

  /** A device joins, as a profile ({ id, name, colorIndex, hat }) or as a guest. */
  join(device, prof = null) {
    if (this.players.length >= this.maxPlayers || this.has(device.id)) return null;
    const used = new Set(this.players.map((p) => p.colorIndex));
    const free = PLAYER_COLORS.findIndex((_, i) => !used.has(i));
    const colorIndex = prof && PLAYER_COLORS[prof.colorIndex] && !used.has(prof.colorIndex) ? prof.colorIndex : free;
    const c = PLAYER_COLORS[colorIndex];
    const p = {
      deviceId: device.id, colorIndex, color: c.hex, css: c.css, hat: prof?.hat ?? 1,
      profileId: prof?.id, profileName: prof?.name,
      get name() { return this.profileName || t(`color.${this.colorIndex}`); },
      get deviceLabel() { return deviceLabel(this.deviceId); },
    };
    this.players.push(p);
    return p;
  }

  leave(player) { this.players = this.players.filter((p) => p !== player); }
}
