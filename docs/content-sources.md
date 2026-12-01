# 内容源与构建

所有独立课程内容在相邻的 `systemeduidea` 仓库编辑：

- `projects_data/`：完整课程，沿用原课堂与生成流程。
- `app_content/`：当前网站及 iPad 的任务配置、课程包、独立课文、图片、视频、字幕、提示词、分镜和生成资料。保留原相对路径。
- 工作入口：`systemeduidea/CONTENT_WORKSPACE.md`。

本仓库保留 App/网站、通用课堂、交互模拟算法、学习记录服务和软件测试。组件中的 UI 提示属于应用代码。既有 course_factory 软件兼容层和测试不作为生成内容的编辑入口。

## 本地开发

将 `systemeduidea` 放在本仓库旁边，或设置 `SYSTEMEDU_IDEA_ROOT`：

```bash
python3 scripts/prepare-content.py
python3 scripts/prepare-content.py --check
npm --prefix packages/learning-runtime run build
```

网站 dev/build 和 runtime typecheck/build/test 会自动准备内容。构建副本被 `.gitignore` 忽略，不再重复提交。源文件和副本都被改动时，脚本会报冲突并保留两边文件，不直接覆盖。

新增/修改的应用内容在 idea 仓库通过 `tools/content_delivery.py register <path>` 登记。审核并提交内容后，更新本仓库 `content-sources.json` 的版本锁。默认开发可预览未提交的源改动；正式打包使用 `--require-clean` 检查登记哈希和版本锁，不能把未审核改动悄悄发布。

## 运行包

`scripts/deploy-student.sh pack` 会先校验内容；包内包括构建副本及 `.content/receipt.json`。服务器构建以 `SYSTEMEDU_CONTENT_MODE=packaged` 验证所有副本哈希，不要求服务器有相邻内容仓库。不要设置这个变量来掩盖本地源仓库缺失。

没有自动拉取仓库、生成付费资源或部署生产服务。迁移记录、逐文件与逐节点去向表在 `systemeduidea/docs/content-migration-20261201/`。
