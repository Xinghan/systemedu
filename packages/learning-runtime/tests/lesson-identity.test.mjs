import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const temporary = mkdtempSync(path.join(tmpdir(), 'lesson-identity-'))
let renderIntro, renderReader, readingPages, courseReadingPages, selectCourseReading
try {
  await build({ stdin: { contents: `
    import { createElement } from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { MissionTaskIntro } from './src/mobile/mission-context';
    import { CourseReader } from './src/mobile/course-reader';
    export function renderReader(lesson, reader_page) {
      return renderToStaticMarkup(createElement(CourseReader,{lesson,initial:{reader_page,content_revision:lesson.content_revision},tablet:true,onChange:()=>{},onCommit:async()=>{}}))
    }
    export { readingPages, courseReadingPages } from './src/mobile/reading-pages';
    export { selectCourseReading } from './src/content';
    export function renderIntro(lesson) { return renderToStaticMarkup(createElement(MissionTaskIntro, { lesson })); }
  `, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, loader:{'.css':'empty'}, jsx: 'automatic', platform: 'node', format: 'cjs', outfile: path.join(temporary, 'render.cjs') })
  ;({ renderIntro, renderReader, readingPages, courseReadingPages, selectCourseReading } = createRequire(import.meta.url)(path.join(temporary, 'render.cjs')))
} finally { rmSync(temporary, { recursive: true, force: true }) }

const read = relative => JSON.parse(readFileSync(path.join(process.env.SYSTEMEDU_TEST_RUNTIME || 'dist', relative), 'utf8'))
const catalog = read('content/catalog.json')
const story = read('content/missions/space-expedition.json')
const mission = read('content/missions/space.json')
const nodes = [...mission.micro, ...mission.nodes, ...mission.research]
const lessons = new Map(catalog.courses.flatMap(c => c.modules.map(n => [n.id, read(n.path)])))
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;')

test('all 87 B lessons retain every original and guided block in the primary reading path, including its bookmark', () => {
  const refs = story.chapters.filter(c => c.readingPack).flatMap(c => c.refs)
  assert.equal(new Set(refs).size, 87)
  const checked = new Set()
  globalThis.window = {}
  globalThis.location = new URL('https://classroom.test/')
  try {
    for (const ref of refs) {
      const base = lessons.get(nodes.find(n => n.ref === ref).activityId)
      const b = selectCourseReading(base, true)
      assert.equal(b.sourceLesson, base.lesson, ref + ': no truncated or substituted source')
      const guided = readingPages(base.expeditionReading.lesson)
      const original = readingPages(base.lesson)
      assert.ok(original.length && guided.length, ref)
      const expected = [guided[0], ...original.map(p => ({...p, id:'src:'+p.id})), ...guided.slice(1)]
      const pages = courseReadingPages(b.lesson, b.sourceLesson)
      // Keep all AST-visible paragraphs, code fences, table labels/cells, row ordering and legacy B IDs.
      const block = ({id, markdown, fields, row, rows}) => ({id, markdown, fields, row, rows})
      assert.deepEqual(pages.map(block), expected.map(block), ref)
      assert.equal(new Set(pages.map(p=>p.id)).size, pages.length, ref + ': ambiguous bookmark')
      // Exercise each section on the actual tablet reader, not only the data merger. Two
      // adjacent headings can share a title, so they must not collapse into the same page.
      const sections = []
      for (const p of pages) {
        if (!sections.length || sections.at(-1)[0].sectionKey !== p.sectionKey) sections.push([])
        sections.at(-1).push(p)
      }
      assert.equal(new Set(sections.map(s=>s[0].sectionKey)).size, sections.length, ref + ': reused section key')
      for (const [i, section] of sections.entries()) {
        const html = renderReader(b, section[0].id)
        const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1]
        assert.ok(article, ref)
        const visible = [...article.matchAll(/data-page-id="([^"]+)"/g)].map(m => m[1])
        assert.deepEqual(visible, section.map(p=>p.id), ref + ': restored section ' + i)
        assert.equal(article.includes('data-testid="finish-lesson"'), i === sections.length-1, ref + ': completion before last section')
        if (ref === 'mars-analog-rover:M25' && section.some(p=>p.id.startsWith('src:') && p.markdown.startsWith('```python') && p.markdown.includes('from gpiozero import Motor'))) {
          assert.match(article, /<pre><code[^>]*>[\s\S]*?from gpiozero import Motor[\s\S]*?def right_turn\(\):[\s\S]*?<\/code><\/pre>/)
          checked.add('4WD-code')
        }
        if (ref === 'pick-an-observation-site:M01' && section.some(p=>p.id.startsWith('src:') && p.fields?.some(f=>f.value === '影像编号'))) {
          assert.match(article, /<table>[\s\S]*?影像编号[\s\S]*?能否找回同一张原图？[\s\S]*?能否比较真实尺寸？[\s\S]*?<\/table>/)
          checked.add('image-table')
        }
        if (ref === 'mars-analog-rover:M32' && section.some(p=>p.id.startsWith('src:') && p.markdown.includes('`control-loop.py`'))) {
          assert.match(article, /<code>control-loop\.py<\/code>/)
          checked.add('control-loop')
        }
        if (ref === 'mars-analog-rover:M24' && section.some(p=>p.id.startsWith('src:') && p.markdown.includes('能滚的 4WD 越野底盘'))) {
          assert.match(article, /能滚的 4WD 越野底盘/)
          checked.add('chassis')
        }
      }
    }
  } finally { delete globalThis.window; delete globalThis.location }
  assert.deepEqual(checked, new Set(['chassis','control-loop','4WD-code','image-table']))
})

test('source code fences and tables survive inline reading even when headings have the same name', () => {
  const guided = '# 实验\n\n先猜输出。\n\n再试一次。'
  const source = '# 实验\n\n```python\nprint(4)\n```\n\n| 输入 | 结果 |\n| --- | --- |\n| **4** | 4 |\n| 0 | 0 |'
  const pages = courseReadingPages(guided, source)
  assert.deepEqual(pages.map(p=>p.id), ['s1-p1','src:s1-p1','src:s1-p2','src:s1-p3','s1-p2'])
  assert.deepEqual(pages.slice(1,4).map(p=>[p.markdown,p.fields]), readingPages(source).map(p=>[p.markdown,p.fields]))
  assert.notEqual(pages[0].sectionKey, pages[1].sectionKey)
  assert.notEqual(pages[0].sectionKey, pages.at(-1).sectionKey, 'guided continuation must follow the original')
})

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
    expeditionReading:{lesson:'新正文', assignment:'新作业', brief:{firstMove:'取出试配件',result:'能重测的记录'}, checks:['原始记录可对照；不一致就复测']}}
  assert.equal(selectCourseReading(base, false), base)
  const b = selectCourseReading(base, true)
  assert.deepEqual([b.lesson,b.assignment],['新正文','新作业'])
  assert.equal(b.sourceLesson,base.lesson)
  assert.equal(base.sourceLesson,undefined)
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
