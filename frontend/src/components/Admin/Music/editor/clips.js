// The arrangement: for each track, the pieces of its audio on the timeline.
// Every function returns a new copy, so undo is just keeping the old ones.
// A clip is { id, start (on the timeline), offset (into the audio), duration }, in seconds.

export const SHORTEST = 0.05;

let counter = 0;
export const newId = () => `c${Date.now().toString(36)}-${(counter += 1)}`;

export const wholeClip = (duration) => ({ id: newId(), start: 0, offset: 0, duration });
export const clipEnd = (clip) => clip.start + clip.duration;
export const arrangementEnd = (arrangement) => Math.max(0, ...Object.values(arrangement).flat().map(clipEnd));

const onTrack = (arrangement, name, change) => ({ ...arrangement, [name]: change(arrangement[name] ?? []) });

function halves(clip, at) {
  if (at <= clip.start + SHORTEST || at >= clipEnd(clip) - SHORTEST) return null;
  const first = at - clip.start;
  return [
    { ...clip, duration: first },
    { id: newId(), start: at, offset: clip.offset + first, duration: clip.duration - first },
  ];
}

/** Cuts one clip in two. Returns the same arrangement if `at` isn't inside it. */
export function splitClip(arrangement, name, id, at) {
  const clip = arrangement[name]?.find((c) => c.id === id);
  const parts = clip && halves(clip, at);
  return parts ? onTrack(arrangement, name, (clips) => clips.flatMap((c) => (c.id === id ? parts : [c]))) : arrangement;
}

/** Cuts every clip that `at` passes through. */
export function splitEverything(arrangement, at) {
  let next = arrangement;
  for (const [name, clips] of Object.entries(arrangement)) {
    for (const clip of clips) next = splitClip(next, name, clip.id, at);
  }
  return next;
}

export const moveClip = (arrangement, name, id, start) =>
  onTrack(arrangement, name, (clips) => clips.map((c) => (c.id === id ? { ...c, start: Math.max(0, start) } : c)));

export const removeClip = (arrangement, name, id) =>
  onTrack(arrangement, name, (clips) => clips.filter((c) => c.id !== id));

/** Puts a copy straight after the clip. */
export function copyClip(arrangement, name, id) {
  const clip = arrangement[name]?.find((c) => c.id === id);
  if (!clip) return { arrangement, id: null };
  const copy = { ...clip, id: newId(), start: clipEnd(clip) };
  return { arrangement: onTrack(arrangement, name, (clips) => [...clips, copy]), id: copy.id };
}

// Undo and redo.
export const emptyHistory = { past: [], present: {}, future: [] };

export const commit = (history, next) =>
  next === history.present ? history : { past: [...history.past.slice(-99), history.present], present: next, future: [] };

export const undo = (history) =>
  history.past.length
    ? { past: history.past.slice(0, -1), present: history.past.at(-1), future: [history.present, ...history.future] }
    : history;

export const redo = (history) =>
  history.future.length
    ? { past: [...history.past, history.present], present: history.future[0], future: history.future.slice(1) }
    : history;

const everyStep = (history, change) => ({
  past: history.past.map(change),
  present: change(history.present),
  future: history.future.map(change),
});

/** A track that has just appeared is added to every step, so undo never makes it vanish. */
export const introduce = (history, name, clips) => everyStep(history, (a) => ({ ...a, [name]: clips }));

export const forget = (history, name) => everyStep(history, ({ [name]: _gone, ...rest }) => rest);
