export interface Resource { media_url?: string; poster_url?: string; title?: string; url?: string; purpose?: string; focus?: string; detail?: string; publisher?: string }
export interface Exercise { id?: string; question?: string; prompt?: string; type?: string; options?: string[]; correct?: number | string; answer?: string; explanation?: string }
export interface Interaction { id: string; title: string; mode: string; path?: string; exercises: Exercise[]; presentation_platform?: 'ios'; presentation_revision?: string }
export interface Theory { theory_id: string; aliases?: string[]; title: string; body_markdown?: string; level_bodies?: { level: string; body_markdown: string }[]; exercises?: Exercise[] }
export interface Slide { slide_id?: string; title: string; kind?: string; body_markdown?: string; audio_script?: string; audio_path?: string; payload?: Record<string, unknown> }
export type LessonBrief = { firstMove: string; result: string }
export interface CourseLesson {
  /** The original textbook is part of the main reading sequence in the Mars guided edition. */
  sourceLesson?: string
  course_id: string; content_version: string; module_id: string; title: string; core_question?: string; lesson: string; assignment: string; asset_base: string
  resources: Resource[]; theories: Theory[]; slides: Slide[]; interactions: Interaction[]; external_resources?: Record<string, Resource[]>
  foundations?: {id: string; title: string; body_markdown: string}[]; assessments?: {id: string; title: string; questions: Exercise[]}[]; downloads?: Resource[]
  lab_url?: string; response_prompts?: { title: string; hint?: string; example?: string; fields: {id: string; label: string; type: string; options?: string[]; placeholder?: string}[] }[]
  course_position?: { course: string; stage: string; number: number; total: number }
  mission_brief?: { speaker: string; message: string }
  expedition?: { chapterId: string; chapterTitle: string; chapterNumber: number; projectTitle?: string; projectStage?: number; act: string; image: string; arrival: string; actions: string[]; outcome: string; step: number; total: number; commanderImage: string; entryChecks?: string[]; brief?: LessonBrief }
  expeditionReading?: { lesson: string; assignment: string; checks: string[]; brief?: LessonBrief; sourceNote?: string; concepts?: Record<string, {title:string; K1:string; K3:string}> }
  learning_output?: string
  accentHex?: string
  content_revision?: string
  content_history?: { revision: string; title: string; notice: string; questions: {key: string; question: string; options?: string[]}[] }
}
export interface CatalogNode { id: string; moduleId: string; title: string; path: string }
export interface Catalog { schemaVersion: number; courses: { id: string; accentHex?: string; modules: CatalogNode[] }[] }
export function selectCourseReading(base: CourseLesson, inExpedition: boolean): CourseLesson {
  const reading = base.expeditionReading
  if (!inExpedition || !reading || !base.expedition) return base
  const theories = reading.concepts ? base.theories.map(t => {
    const card = reading.concepts?.[t.theory_id]
    if (!card) return t
    return { ...t, title:card.title, body_markdown:card.K1, level_bodies:
      t.level_bodies?.map(level => ({...level, body_markdown: level.level === 'K1' ? card.K1 : level.level === 'K3' ? card.K3 : level.body_markdown})) }
  }) : base.theories
  return { ...base, theories, lesson: reading.lesson, assignment: reading.assignment,
    ...(reading.brief ? { sourceLesson: base.sourceLesson ?? base.lesson } : {}),
    expedition: { ...base.expedition, entryChecks: reading.checks, brief: reading.brief } }
}
export async function loadLesson(activity: string, inExpedition = false): Promise<CourseLesson> {
  const response = await fetch('content/catalog.json')
  if (!response.ok) throw new Error('课程目录无法读取，请重新安装课程包。')
  const catalog = await response.json() as Catalog
  const course = catalog.courses.find(course => course.modules.some(node => node.id === activity))
  const node = course?.modules.find(node => node.id === activity)
  if (!node) throw new Error('这份记录对应的课程版本尚未安装。原记录仍可在“我的”中导出。')
  if (!/^\/content\/modules\/[a-f0-9]+\.json$/.test(node.path)) throw new Error('课程路径不正确。')
  const file = await fetch(node.path)
  if (!file.ok) throw new Error('本节内容缺失，请重新安装课程包。')
  return selectCourseReading({ ...await file.json(), accentHex: course?.accentHex }, inExpedition)
}
export function assetURL(value: string, base: string): string {
  const preview = value.match(/^\/preview\/(lightkurve|pvlib|teachopencadd)\/media\?path=(.+)$/)
  if (preview) return '/content/assets/'+({lightkurve:'lightkurve-transit-detective',pvlib:'pvlib-solar-forecast-station',teachopencadd:'teachopencadd-candidate-research'}[preview[1]])+'/'+decodeURIComponent(preview[2])
  const file = value.match(/^\/api\/(?:my|library)\/projects\/([A-Za-z0-9_-]+)\/files\/(.+)$/)
  if (file) return '/content/assets/'+file[1]+'/'+file[2]
  if (/^(knodes|downloads|practice)\//.test(value) && base.startsWith('/content/assets/')) return base.split('/').slice(0,4).join('/')+'/'+value
  if (/^https?:\/\//.test(value) || value.startsWith('/')) return value
  return new URL(value, new URL(base, location.href)).href
}
