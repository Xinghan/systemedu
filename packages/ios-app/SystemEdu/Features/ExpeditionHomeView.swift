import SwiftUI

struct ExpeditionHomeView: View {
    let story: Expedition
    let mission: TabletMission
    let chapter: ExpeditionChapter
    let profile: CrewProfile
    let completed: Int
    let actionTitle: String
    var onOpenProfile: () -> Void = {}
    var onReviewChapter: (ExpeditionChapter) -> Void = { _ in }
    var onReplayBriefing: () -> Void = {}
    let onContinue: () -> Void
    private var current: Int { story.chapters.firstIndex { $0.id == chapter.id } ?? 0 }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 26) {
                introduction.contentShape(Rectangle())
                if let brief = chapter.projectBrief {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("当前任务 · 第 \(current + 1) 阶段").font(.caption.bold()).foregroundStyle(Color.expeditionGold)
                        Label(chapter.title, systemImage: "map").font(.title2.bold())
                            .accessibilityIdentifier("expedition-project-brief")
                        Text(chapter.arrival)
                        Text("本阶段作品：" + chapter.delivery.title).font(.subheadline)
                        Text("现在先做：" + brief.start).font(.headline)
                        Button(action: onContinue) {
                            Label(actionTitle, systemImage: "arrow.right.circle.fill").font(.headline)
                                .padding(.horizontal, 18).frame(minHeight: 44)
                                .background(Color.expeditionGold, in: Capsule()).foregroundStyle(Color.expeditionNight)
                        }.buttonStyle(.plain).accessibilityIdentifier("expedition-continue")
                        DisclosureGroup("怎样判断一份证据还不够？") {
                            Text(brief.example).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 6)
                        }
                        if let route = brief.route, !route.isEmpty {
                            DisclosureGroup("七章的作品怎样接起来？") {
                                VStack(alignment: .leading, spacing: 8) {
                                    ForEach(route, id: \.self) { Text($0) }
                                }.frame(maxWidth: .infinity, alignment: .leading).padding(.top, 6)
                            }
                        }
                    }.padding(20).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.expeditionPanel, in: RoundedRectangle(cornerRadius: 16))
                } else {
                    currentTask
                }
                if chapter.showChecksAtEntry == true {
                    VStack(alignment: .leading, spacing: 10) {
                        Label("做完这章的课，再用作品检查这些事", systemImage: "checklist").font(.headline)
                            .accessibilityIdentifier("expedition-entry-rubric")
                        ForEach(chapter.delivery.checks, id: \.self) { check in
                            Label(check, systemImage: "circle").labelStyle(.titleAndIcon)
                        }
                    }.padding(20).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.expeditionPanel, in: RoundedRectangle(cornerRadius: 16))
                }
                Button(action: onReplayBriefing) { Label("重看本章任务简报", systemImage: "play.circle").frame(minHeight: 44) }
                    .accessibilityIdentifier("expedition-chapter-film")
                if let overview = story.overview {
                    VStack(alignment: .leading, spacing: 10) {
                        HStack { Label(story.title + " · 阶段地图", systemImage: "map").font(.title2.bold()); Spacer(); Text("\(completed) / \(story.chapters.count) 章已入档").font(.subheadline).foregroundStyle(Color.expeditionGold) }
                        Text("每个阶段都有一份作品。点开当前任务，查看做法和验收标准。").font(.subheadline).foregroundStyle(.white.opacity(0.7))
                        Text(SimulatorCourseReview.enabled ? "模拟器自由验收：所有章节和课节均可查看，跳看不代表完成。" : "从「现在出发」继续任务，也可以点开已入档章节回看。").font(.caption).foregroundStyle(.white.opacity(0.6))
                    }.accessibilityIdentifier("expedition-map-introduction")
                    ForEach(Array(overview.acts.enumerated()), id: \.element.id) { index, act in
                        VStack(alignment: .leading, spacing: 16) {
                            HStack(alignment: .top, spacing: 16) {
                                Image(systemName: act.symbol).font(.title2).foregroundStyle(Color.expeditionGold).frame(width: 44, height: 44).background(Color.expeditionGold.opacity(0.12), in: RoundedRectangle(cornerRadius: 14))
                                VStack(alignment: .leading, spacing: 6) {
                                    Text("\(String(format: "%02d", index + 1)) / \(act.title)").font(.headline)
                                    Text(act.summary).font(.subheadline).foregroundStyle(.white.opacity(0.7))
                                }
                            }
                            LazyVGrid(columns: [GridItem(.adaptive(minimum: 185, maximum: 270), spacing: 14)], alignment: .leading, spacing: 14) {
                                ForEach(story.chapters.filter { act.chapters.contains($0.id) }) { item in
                                    if item.id == chapter.id {
                                        Button(action: onContinue) { mapCard(item) }.buttonStyle(.plain)
                                            .accessibilityLabel("进入当前任务：" + item.title).accessibilityIdentifier("expedition-map-current")
                                    } else if SimulatorCourseReview.enabled {
                                        Button { onReviewChapter(item) } label: { mapCard(item) }.buttonStyle(.plain)
                                            .accessibilityLabel("自由查看：" + item.title).accessibilityIdentifier("expedition-preview-" + item.id)
                                    } else if (story.chapters.firstIndex { $0.id == item.id } ?? 0) < current {
                                        Button { onReviewChapter(item) } label: { mapCard(item) }.buttonStyle(.plain).accessibilityLabel("回看：" + item.title).accessibilityIdentifier("expedition-review-" + item.id)
                                    } else { mapCard(item).accessibilityElement(children: .combine).accessibilityIdentifier("expedition-stop-" + item.id) }
                                }
                            }
                        }.padding(20).background(Color.expeditionPanel.opacity(0.65), in: RoundedRectangle(cornerRadius: 22))
                    }
                    Label("最终交付：" + story.goal, systemImage: "tray.full.fill").font(.headline).foregroundStyle(Color.expeditionGold)
                    Text(overview.boundary).font(.callout).lineSpacing(5).foregroundStyle(.white.opacity(0.65))
                }
                Text("场景为故事插画；观测与试验结果来自你的实际操作。所有身份沿同一条任务路线前进。").font(.caption).foregroundStyle(.white.opacity(0.45))
            }.padding(.horizontal, 26).padding(.bottom, 34).frame(maxWidth: 1200).frame(maxWidth: .infinity)
        }
    }
    private var introduction: some View {
        ZStack(alignment: .leading) {
            BundledMissionImage(path: mission.homeImage).allowsHitTesting(false)
            LinearGradient(colors: [.expeditionNight.opacity(0.94), .expeditionNight.opacity(0.75), .expeditionNight.opacity(0.3)], startPoint: .leading, endPoint: .trailing).allowsHitTesting(false)
            HStack(alignment: .center, spacing: 26) {
                VStack(alignment: .leading, spacing: 12) {
                    Text("SYSTEMEDU / 项目总览").font(.caption.bold()).tracking(3).foregroundStyle(Color.expeditionGold)
                    Text(story.title).font(.system(size: 36, weight: .bold)).accessibilityIdentifier("project-home-title")
                    Text(story.overview?.question ?? story.goal).font(.title3.bold()).accessibilityIdentifier("expedition-overview-question")
                    Text(story.overview?.summary ?? story.subtitle).font(.subheadline).lineSpacing(5).foregroundStyle(.white.opacity(0.8)).fixedSize(horizontal: false, vertical: true)
                    Text("最终作品：" + story.goal).font(.subheadline.weight(.semibold)).fixedSize(horizontal: false, vertical: true)
                    HStack(spacing: 20) {
                        Label("\(story.chapters.count) 个阶段", systemImage: "point.topleft.down.to.point.bottomright.curvepath")
                        Label("已完成 \(completed) / \(story.chapters.count) 个阶段", systemImage: "checkmark.seal")
                    }.font(.caption).foregroundStyle(Color.expeditionGold)
                }.frame(maxWidth: .infinity, alignment: .leading)
                Button(action: onOpenProfile) {
                    VStack(spacing: 10) {
                        if profile.avatarFraming == "full-body-v1" { CrewFullPortrait(profile: profile).frame(width: 140) }
                        else { CrewAvatar(profile: profile, size: 96) }
                        Text(profile.name).font(.title3.bold())
                        Text(profile.role.title).font(.subheadline).foregroundStyle(Color.expeditionGold)
                        Text("查看队员档案").font(.caption).foregroundStyle(.white.opacity(0.65))
                    }.frame(width: 160).padding(.vertical, 18).background(Color.expeditionNight.opacity(0.7), in: RoundedRectangle(cornerRadius: 22))
                }.buttonStyle(.plain).accessibilityLabel("查看\(profile.name)的队员档案").accessibilityIdentifier("crew-open-profile")
            }.padding(28)
        }.frame(minHeight: 290).clipShape(RoundedRectangle(cornerRadius: 26))
    }
    private var currentTask: some View {
        Button(action: onContinue) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 24) { taskImage.frame(width: 240, height: 210); taskCopy.frame(minWidth: 370, maxWidth: .infinity, alignment: .leading) }
                VStack(alignment: .leading, spacing: 18) { taskImage.frame(height: 185); taskCopy }
            }.padding(22).background(Color.expeditionPanel, in: RoundedRectangle(cornerRadius: 22))
                .overlay(RoundedRectangle(cornerRadius: 22).stroke(Color.expeditionGold.opacity(0.55), lineWidth: 1))
        }.buttonStyle(.plain).accessibilityIdentifier("expedition-continue")
    }
    private var taskImage: some View {
        BundledMissionImage(path: chapter.image).clipShape(RoundedRectangle(cornerRadius: 16))
            .overlay(alignment: .topLeading) { Label("当前任务", systemImage: "location.fill").font(.caption.bold()).padding(9).background(Color.expeditionNight.opacity(0.88), in: Capsule()).padding(10) }
    }
    private var taskCopy: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("第 \(current + 1) 阶段 / 共 \(story.chapters.count) 个阶段").font(.caption.bold()).foregroundStyle(Color.expeditionGold)
            Text(chapter.title).font(.title2.bold()).accessibilityIdentifier("expedition-chapter-title")
            Text(chapter.arrival).font(.subheadline).lineSpacing(4).foregroundStyle(.white.opacity(0.75))
            Label("带走：" + chapter.delivery.title, systemImage: "shippingbox").font(.subheadline).foregroundStyle(.white.opacity(0.9))
            HStack { Text(actionTitle); Image(systemName: "arrow.right") }.font(.headline).padding(.horizontal, 20).padding(.vertical, 12).foregroundStyle(Color.expeditionNight).background(Color.expeditionGold, in: Capsule())
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private func mapCard(_ item: ExpeditionChapter) -> some View {
        let index = story.chapters.firstIndex { $0.id == item.id } ?? 0
        let isCurrent = item.id == chapter.id
        return VStack(alignment: .leading, spacing: 9) {
            BundledMissionImage(path: item.image).frame(height: 105).clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(alignment: .topLeading) {
                    Label(isCurrent ? "现在出发" : SimulatorCourseReview.enabled ? "自由查看" : index < current ? "已入档" : "依次解锁", systemImage: isCurrent ? "arrow.right.circle.fill" : SimulatorCourseReview.enabled ? "play.circle" : index < current ? "checkmark.circle.fill" : "lock.fill")
                        .font(.caption2.bold()).padding(7).background(isCurrent ? Color.expeditionGold : Color.expeditionNight.opacity(0.9), in: Capsule()).foregroundStyle(isCurrent ? Color.expeditionNight : .white).padding(7)
                }
            Text(String(format: "%02d", index + 1) + "  " + item.title).font(.subheadline.bold()).fixedSize(horizontal: false, vertical: true)
            Text("收获 · " + item.delivery.title).font(.caption).lineSpacing(3).foregroundStyle(.white.opacity(0.65)).fixedSize(horizontal: false, vertical: true)
        }.padding(10).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(isCurrent ? Color.expeditionGold.opacity(0.09) : Color.expeditionNight.opacity(0.4), in: RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(isCurrent ? Color.expeditionGold : .white.opacity(0.07), lineWidth: isCurrent ? 2 : 1))
    }
}

struct ExpeditionOverviewSheet: View {
    let story: Expedition
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section {
                    Text(story.overview?.question ?? story.title).font(.title2.bold())
                    Text(story.subtitle)
                } header: { Text("你要做什么") }
                Section("最终作品与验收") {
                    Text(story.goal)
                    if let overview = story.overview { Text(overview.boundary).font(.callout).foregroundStyle(.secondary) }
                }
                Section("项目路线") {
                    ForEach(Array(story.chapters.enumerated()), id: \.element.id) { index, item in
                        VStack(alignment: .leading, spacing: 5) {
                            Text("\(index + 1). " + item.title).font(.headline)
                            Text("阶段作品：" + item.delivery.title).font(.subheadline).foregroundStyle(.secondary)
                        }
                    }
                }
            }.navigationTitle(story.title + " · 项目总览").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("完成") { dismiss() } } }
        }.preferredColorScheme(.dark)
    }
}
