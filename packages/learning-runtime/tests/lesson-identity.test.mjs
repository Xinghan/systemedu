import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const temporary = mkdtempSync(path.join(tmpdir(), 'lesson-identity-'))
let renderIntro, renderReader, readingPages, selectCourseReading
try {
  await build({ stdin: { contents: `
    import { createElement } from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { MissionTaskIntro } from './src/mobile/mission-context';
    import { CourseReader } from './src/mobile/course-reader';
    export function renderReader(lesson) {
      return renderToStaticMarkup(createElement(CourseReader,{lesson,initial:{},tablet:true,onChange:()=>{},onCommit:async()=>{}}))
    }
    export { readingPages } from './src/mobile/reading-pages';
    export { selectCourseReading } from './src/content';
    export function renderIntro(lesson) { return renderToStaticMarkup(createElement(MissionTaskIntro, { lesson })); }
  `, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, loader:{'.css':'empty'}, jsx: 'automatic', platform: 'node', format: 'cjs', outfile: path.join(temporary, 'render.cjs') })
  ;({ renderIntro, renderReader, readingPages, selectCourseReading } = createRequire(import.meta.url)(path.join(temporary, 'render.cjs')))
} finally { rmSync(temporary, { recursive: true, force: true }) }

const read = relative => JSON.parse(readFileSync(path.join(process.env.SYSTEMEDU_TEST_RUNTIME || 'dist', relative), 'utf8'))
const catalog = read('content/catalog.json')
const story = read('content/missions/space-expedition.json')
const mission = read('content/missions/space.json')
const nodes = [...mission.micro, ...mission.nodes, ...mission.research]
const lessons = new Map(catalog.courses.flatMap(c => c.modules.map(n => [n.id, read(n.path)])))
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;')

test('all 87 Mars classrooms teach their own task before any stage checklist', () => {
  const intros = new Set()
  globalThis.window = {}
  globalThis.location = new URL('https://classroom.test/')
  try {
    for (const chapter of story.chapters.filter(c => c.readingPack)) {
      for (const ref of chapter.refs) {
        const base = lessons.get(nodes.find(n => n.ref === ref).activityId)
        const lesson = selectCourseReading(base,true)
        assert.ok(!base.expedition.brief, ref)
        const html = renderReader(lesson)
        const first = readingPages(lesson.lesson)[0]
        assert.ok(!first.fields && !/^(?:[>#|\-]|\[\[|Module:)/.test(first.markdown),ref)
        const bookmark = 'data-page-id="' + first.id + '"'
        const intro = html.indexOf(bookmark)
        const action = html.indexOf(escape(lesson.expedition.brief.firstMove))
        const result = html.indexOf(escape(lesson.expedition.brief.result))
        const checks = html.indexOf('<details class="mission-entry-checks">')
        const context = html.indexOf(escape(chapter.arrival),checks)
        assert.ok(intro >= 0 && intro < action && action < result && result < checks && checks < context,ref)
        assert.ok(chapter.delivery.checks.every(s => html.indexOf(escape(s),context) > context),ref)
        assert.equal(html.split(bookmark).length,2,ref + ': opening rendered once')
        assert.ok(!intros.has(first.markdown),ref + ': duplicate opening')
        intros.add(first.markdown)
      }
    }
  } finally { delete globalThis.window; delete globalThis.location }
  assert.equal(intros.size,87)
})

test('a B entry opts into new text, work and opening checks without changing standalone A or progress keys', () => {
  const base = {title:'甲', course_id:'old-course', module_id:'M01', content_version:'1', lesson:'原正文', assignment:'原作业',
    expedition:{chapterId:'build', chapterTitle:'造车', image:'image.webp', step:1, total:2, arrival:'为什么要造', actions:['取出试配件'], outcome:'能测试的原型车'},
    expeditionReading:{lesson:'新正文', assignment:'新作业', checks:['原始记录可对照；不一致就复测']}}
  assert.equal(selectCourseReading(base, false), base)
  const b = selectCourseReading(base, true)
  assert.deepEqual([b.lesson,b.assignment],['新正文','新作业'])
  assert.deepEqual([b.course_id,b.content_version,b.module_id],[base.course_id,base.content_version,base.module_id])
  assert.match(renderIntro(b), /原始记录可对照；不一致就复测/)
  assert.doesNotMatch(renderIntro(base), /开工前看/)
  assert.equal(base.lesson,'原正文')
  const original = {...base, expeditionReading:undefined}
  assert.equal(selectCourseReading(original,true),original)
  const scoped = {...base, theories:[{theory_id:'same',title:'原卡', level_bodies:[{level:'K1',body_markdown:'旧稿'}],exercises:[{id:'keep'}]}],
    expeditionReading:{...base.expeditionReading, concepts:{same:{title:'复查', K1:'新例', K3:'迁移'}}}}
  const card = selectCourseReading(scoped,true).theories[0]
  assert.equal(card.level_bodies[0].body_markdown,'新例')
  assert.equal(card.exercises[0].id,'keep')
  assert.equal(selectCourseReading(scoped,false).theories[0].title,'原卡')
})

test('every expedition node shows its lesson identity instead of repeating the chapter introduction', () => {
  for (const chapter of story.chapters) {
    for (const [index, ref] of chapter.refs.entries()) {
      const node = nodes.find(node => node.ref === ref)
      const lesson = lessons.get(node.activityId)
      assert.equal(node.title, lesson.title, `${ref}: native and reader titles must agree`)
      const html = renderIntro(lesson)
      assert.ok(html.includes(`<h1>${escape(lesson.title)}</h1>`), ref)
      assert.ok(html.includes(`本章第 ${index + 1} / ${chapter.refs.length} 节`), ref)
      if (chapter.refs.length > 1 && lesson.learning_output) {
        assert.ok(html.includes(escape(lesson.learning_output)), `${ref}: its own output`)
        assert.ok(!html.includes('mission-action-steps'), `${ref}: no repeated chapter-wide task list`)
      }
    }
  }
})

test('different reading lengths belong to distinct lessons and never remove route nodes', () => {
  const chapter = story.chapters.find(chapter => chapter.id === 'research-P1')
  assert.deepEqual(chapter.refs, [1, 2, 3, 4, 5].map(n => `lightkurve-transit-detective:M0${n}`))
  const lessonNodes = chapter.refs.map(ref => nodes.find(node => node.ref === ref))
  const counts = lessonNodes.map(node => new Set(readingPages(lessons.get(node.activityId).lesson).map(page => page.section)).size)
  assert.equal(new Set(lessonNodes.map(node => node.title)).size, 5)
  assert.ok(counts[2] > counts[3], 'the reported shorter next lesson still retains its own identity')
  assert.equal(new Set(story.chapters.flatMap(c => c.refs)).size, nodes.length)
})
