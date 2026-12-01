import stageFilmCopy from "./space-stage-films.json"
// Arrival videos are presentation preferences, not completion or assessment records.
export type SpaceStage = 1 | 2 | 3 | 4 | 5
export const SPACE_STAGE_FILMS = stageFilmCopy satisfies Record<SpaceStage, { title: string; description: string }>

export function spaceStageFilm(level: SpaceStage) {
  return { ...SPACE_STAGE_FILMS[level], level,
    src: `/mission/space/video/stage-${level}-v1.mp4`,
    captions: `/mission/space/video/stage-${level}-zh.vtt`,
  }
}

export const stageFilmSeenKey = (level: SpaceStage) => `systemedu:mission:space:stage-film:${level}:v1`
const seenInSession = new Set<SpaceStage>()
export function hasSeenStageFilm(level: SpaceStage) {
  try { return seenInSession.has(level) || localStorage.getItem(stageFilmSeenKey(level)) === "1" }
  catch { return seenInSession.has(level) }
}
export function rememberStageFilm(level: SpaceStage) {
  seenInSession.add(level)
  try { localStorage.setItem(stageFilmSeenKey(level), "1") }
  catch { /* A denied browser preference must never prevent starting a course. */ }
}
