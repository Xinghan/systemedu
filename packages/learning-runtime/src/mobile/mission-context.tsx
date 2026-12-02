import { Camera, CheckCircle2, Flag, Focus, PackageCheck, ScanLine, UserRound } from 'lucide-react'
import type { CourseLesson } from '../content'
import type { ReactNode } from 'react'

export interface CrewIdentity { name: string; role: string; duty: string; avatar: string }
declare global { interface Window { __systemeduCrew?: CrewIdentity } }
export function currentCrew(): CrewIdentity | undefined {
  const value = window.__systemeduCrew
  if (!value || typeof value.name !== 'string' || typeof value.role !== 'string' || typeof value.avatar !== 'string') return undefined
  if (!(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value.avatar) && value.avatar.length < 150000) && !/^\/mission\/space\/expedition-v2\/crew\/(observer|engineer|navigator)\.png$/.test(value.avatar)) return undefined
  return {name:value.name.slice(0,20),role:value.role.slice(0,30),duty:String(value.duty ?? '').slice(0,100),avatar:value.avatar}
}
export function CrewPortrait({crew, size = 'normal'}: {crew?: CrewIdentity; size?: 'normal' | 'small'}) {
  return crew ? <img className={'mission-crew-portrait '+size} src={crew.avatar} alt={`${crew.name}的卡通形象`}/> : <UserRound size={30}/>
}
export function MissionTaskIntro({lesson, crew, entry, opening}: {lesson: CourseLesson; crew?: CrewIdentity; entry?: ReactNode; opening?: ReactNode}) {
  const mission = lesson.expedition
  if (!mission) return null
  if (mission.brief) return <section className="mission-task-intro mission-scoped-intro" aria-label="本节任务说明">
    <div className="mission-scene"><img src={mission.image} alt=""/><div>
      <span>{mission.projectTitle} · 第 {mission.projectStage ?? mission.chapterNumber} 阶段 · {mission.chapterTitle} · 本章第 {mission.step} / {mission.total} 节</span>
      <h1>{lesson.title}</h1>{opening}
    </div></div>
    <div className="mission-practice"><div><strong>先动手</strong><p>{mission.brief.firstMove}</p></div>
      <div><strong>这节做到什么程度？</strong><p>{mission.brief.result}</p></div></div>
    {entry && <div className="mission-intro-entry">{entry}</div>}
    {mission.entryChecks && <details className="mission-entry-checks"><summary>阶段结束时再核对：《{mission.outcome}》</summary>
      <p>{mission.arrival}</p><p><strong>完成这几个课节后，再用自己的作品逐项检查：</strong></p>
      <ul>{mission.entryChecks.map(check => <li key={check}>{check}</li>)}</ul>
    </details>}
  </section>
  const icons = mission.chapterId === 'first-contact' ? [Focus, ScanLine, Camera] : [Focus, ScanLine, PackageCheck]
  return <section className="mission-task-intro" aria-label="本节任务说明">
    <div className="mission-scene"><img src={mission.image} alt={`${mission.chapterTitle}的任务场景`}/><div><span>{mission.projectTitle && `${mission.projectTitle} · `}第 {mission.projectStage ?? mission.chapterNumber} 阶段 · {mission.chapterTitle}</span><h1>{lesson.title}</h1><p>{lesson.core_question || mission.arrival}</p></div></div>
    <div className="mission-owner"><CrewPortrait crew={crew}/><div><strong>{crew ? `${crew.name}，这是你的任务` : '这是你的任务'}</strong><p>{crew ? `${crew.role} · ${crew.duty}` : '把自己的观察和操作留在作品中'}</p></div><span className="mission-step-count">本章第 {mission.step} / {mission.total} 节</span></div>
    {mission.total > 1 && lesson.learning_output ? <div className="mission-lesson-goal"><PackageCheck size={24}/><div><strong>本节要留下</strong><p>{lesson.learning_output}</p></div></div> : <ol className="mission-action-steps">{mission.actions.map((text,index) => {const Icon=icons[index % icons.length];return <li key={text}><Icon size={21}/><span><small>0{index+1}</small>{text}</span></li>})}</ol>}
    <div className="mission-outcome"><Flag size={20}/><span>{mission.total > 1 ? '汇入本章作品' : '本章带走'}<strong>{mission.outcome}</strong></span></div>
    {mission.entryChecks && <details open={mission.step === 1} className="mission-entry-checks"><summary>开工前看：这章怎样算完成？</summary>
      {mission.step === 1 && <><p>{mission.arrival}</p><p><strong>先做这一步：</strong>{mission.actions[0]}</p></>}
      <ul>{mission.entryChecks.map(check => <li key={check}>{check}</li>)}</ul>
      <p>把自检结论和证据一起留下。模拟、推演和实物测试请分别标明。</p>
    </details>}
    {entry && <div className="mission-intro-entry">{entry}</div>}
  </section>
}
export function MissionOperationBar({crew, title, saved}: {crew?: CrewIdentity; title: string; saved?: boolean}) {
  return <div className={'mission-operation-bar'+(saved ? ' is-saved' : '')} aria-label="队员操作席">
    <CrewPortrait crew={crew} size="small"/><div><strong>{crew ? `${crew.name}的操作席` : '你的操作席'}</strong><span>{saved ? '作品已保存，返回课堂后可整理本章成果。' : title}</span></div>
    {saved && <CheckCircle2 size={22} aria-label="作品已保存"/>}
  </div>
}
