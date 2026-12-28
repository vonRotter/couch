// Couch's profiles, as this game uses them: read from the browser's storage (see couch.js). Only two things are ever
// written back, both the child's own settings: read-aloud (voice, babble) and "Help me play" (assist.js).

const LIST_KEY = 'couch-party.profiles';

export function listProfiles() {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

function change(id, patch) {
  const list = listProfiles();
  const i = list.findIndex((p) => p.id === id);
  if (i < 0) return;
  list[i] = { ...list[i], ...patch };
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
}

export const setProfileVoice = (id, voice, babble) => change(id, { voice, babble });
export const setProfileAssist = (id, assist) => change(id, { assist });
