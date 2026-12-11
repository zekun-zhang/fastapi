# 会话记录：游戏改进、eval 讨论、skill 选型（2026-12-10 至 12-11）

**TLDR**
- 游戏：3D 变变车换上了自然的中文语音和真实汽车声音，结束画面改成“下一关”默认 5 秒倒计时，山更高更明显；新做了 2D 横版变变车（100 关每关都不一样），单独发布。
- 流程：定下了“先写 spec，再按 spec 选 skill”，每个项目都有 `SKILLS.md`，每个长回复先写 TLDR，每次 agent 运行都要留记录。
- skill：6 个基础 skill 已装（目前在这个仓库），agent-skills 已装；游戏 skill、基础 hook、云端启动脚本还在等你点头。

## 1. 做了什么（成果）

| 成果 | 结果 | 提交 |
|---|---|---|
| 网络 | 环境本来就不限制外网，4 个主机都通（`kenney.nl` 网站本身拒绝脚本访问，改从 itch.io / OpenGameArt 拿） | — |
| 中文语音 | 改用 edge-tts 的 Xiaoxiao（比 Kokoro 的中文自然） | 已合并 |
| 汽车声音 | 换成 OpenGameArt 的 CC0 真实录音（喇叭、发动机、铃铛、水花、泥巴） | 已合并 |
| 结束画面 | “下一关”是默认大按钮，5 秒自动倒计时，“再开一次”在下面 | 已合并 |
| 3D 的山 | 高度 8.5 → 24，棕色岩石 + 雪顶 + 两边雪峰；车到山脚时镜头后退上抬 | `79cc88e`、`1fa8435` |
| 2D 横版变变车 | Canvas 2D，100 关每关随机种子生成不同地形和场景，车停下时头上有想法泡泡；全部测试和 33 张截图检查通过 | `12e638d`、`abad568` |
| 3D 设计简介 | `games/bianbianche/design/game-brief.md` 草稿 | `383ec5f` |
| skill 清单 | 根目录 `SKILLS.md`、`games/bianbianche/SKILLS.md` | `6c9f8ad` |
| 默认 skill 清单 | `docs/claude-global/STARTER-SKILLS.md`（所有项目默认装，项目可关） | `a5c53ee`、`ae110cc` |
| 基础 skill | 6 个装进 `.claude/skills/`，版本锁在 `skills-lock.json` | `fc7bf32` |

**链接**
- 3D 变变车：https://claude.ai/artifact/7EKQtqLHkmpSZHAUBH7qxe
- 2D 变变车：https://claude.ai/artifact/45aKDfojomEubA1vLmptrA

**没做成的**：Kenney 3D 车模型的 agent 撞上用量上限中断，后来做 2D 版就放弃了（分支 `worktree-agent-a15b56ce6e955e25e` 未合并）。

## 2. 定下的决定

1. **eval 分两件事。**
   - “游戏检查”：按每个游戏的设计（玩法、UX、UI、技术）跑测试、截图、看图打分，保留每次结果、和上次比较。自己写一个小 skill（`game-check`）。
   - “真正的 eval”：测做游戏的 agent，用 Claude Code 自带的 `claude plugin eval`（每题跑 3 次，有对照组）。以后再做。
2. **检查标准从设计来**，不由 skill 自己定。每条检查标上对应的设计编号。
3. **每次 agent 运行都要留记录**：Markdown、进 git、开头有 TLDR，写清结论、结果、决定、遗留问题。用 hook 强制。
4. **先写 spec，再按 spec 选 skill**，找 skill 是我的事。每个任务开始前先找有没有现成 skill。
5. **官方 skill 不是默认**：优先用专门的、维护好、用的人多的社区套装；官方只当后备。
6. **两层 skill**：基础层所有项目默认装（项目可关）；spec 层写完 spec 后按需要加。
7. **每个项目一份 `SKILLS.md`**，列出所有 skill 的来源、范围、用途、版本、状态。
8. **每种文档只有一个正式位置**；不同 skill 默认写的位置不同，由我统一，hook 抓多出来的文件。
9. **游戏文档要轻**：一页简介为主（Game Studios 实测文档写太多反而做不出更好的游戏）。
10. **three.js skill 要等 3D 版升级到 r186**，现在是 r128，版本对不上会帮倒忙。

## 3. 每个 skill 的作用

### 基础（所有项目默认装）

| skill | 来源 | 作用 | 状态 |
|---|---|---|---|
| `find-skills` | Vercel | 按统一方法搜索有没有合适的 skill | 已装 |
| `grilling` | Matt Pocock | 一条条追问，直到要求说清楚，再写 spec | 已装 |
| `chief-of-staff` | Matt Pocock | 我负责沟通、派 agent 干活；用 `docs/wiki/` 按日期记下决定 | 已装（作者标“未完成”） |
| `handoff` | Matt Pocock | 会话断了、对话被压缩、换 agent 时写交接文档（存 `docs/handoffs/`） | 已装 |
| `writing-for-agents` | Matt Pocock | 怎么写 `CLAUDE.md`、skill 和给 agent 的任务说明 | 已装 |
| `retro` | Matt Pocock | 复盘 agent 运行，找卡点、改规则 | 已装 |
| `research` | Matt Pocock | 只查一手来源，结论写成 Markdown 存进仓库 | 计划 |
| `wait-what` | Matt Pocock | 你说“没懂”时换个说法重讲 | 计划 |
| `verification-before-completion` | Superpowers 原作者 | 说“做完了”之前必须真的验证 | 计划（先读原文） |
| `diagnosing-bugs` | Matt Pocock | 按步骤排查难查的 bug 和性能问题 | 计划（先读原文） |
| `skill-creator` | Claude Code 自带 | 写 skill 并测试它 | 已有 |
| `/deep-research` | Claude Code 自带 | 多来源调研、交叉核对、附出处 | 已有 |
| `/code-review`、`/simplify`、`/security-review` | Claude Code 自带 | 找 bug、清理代码、安全检查 | 已有 |

### 软件项目

| skill | 来源 | 作用 | 状态 |
|---|---|---|---|
| agent-skills（26 个） | Addy Osmani | spec、拆任务、先写测试、小步实现、审查、性能、上线、文档过时检查 | 已装在这个仓库 |
| `frontend-design`、`ui-taste`、`design-mobile-apps`、`agent-browser`、Trail of Bits | 官方 / 社区 | 界面设计、浏览器操作、安全 | 待审 |

### 网页游戏（只装在 `games/.claude/skills/`）

| skill | 来源 | 作用 |
|---|---|---|
| `reverse-document` | Game Studios | 从现有代码倒推写出游戏简介 |
| `design-review`、`consistency-check` | Game Studios | 审设计、查各文档有没有矛盾 |
| `propagate-design-change` | Game Studios | 设计改了，找出哪些文档和决定跟着过时 |
| `create-stories`、`sprint-status`、`story-done` | Game Studios | 拆任务、看进度、逐条核对验收标准后关任务 |
| `ux-design`、`ux-review` | Game Studios | 用户流程、各种状态、无障碍 |
| `design-system`、`art-bible` | Game Studios | 统一的视觉规范和美术方向 |
| `create-architecture`、`architecture-decision` | Game Studios | 技术设计、记录技术决定 |
| `qa-plan`、`regression-suite`、`smoke-check`、`playtest-report` | Game Studios | 测试计划、回归测试、快速检查、试玩报告 |
| `changelog` | Game Studios | 写更新说明 |
| `test-playable-web-games` | mengto | 真正打开游戏试玩、截图测试 |
| `build-game-audio-feedback` | mengto | 游戏音效和反馈 |
| `optimize-threejs-games` | mengto | 手机上 3D 的性能（3D 版） |
| `endless-riding-parallax` | mengto | 2D 多层视差背景（2D 版） |
| `game-feel` | awesome-gamedev | 手感：弹跳、反馈、过关庆祝 |
| `game-ui-ux` | awesome-gamedev | 游戏界面布局和触摸区域 |
| `level-design`、`procedural-generation` | awesome-gamedev | 关卡设计、随机生成 |
| `create-game-assets` | awesome-gamedev | 做游戏素材 |
| `threejs-*` | cloudai-x | three.js 写法（**等升级到 r186 再装**） |

以上都还没装，状态是“计划”。

### 自己写的

| skill | 作用 | 状态 |
|---|---|---|
| `game-check`（现为 `games/.claude/skills/game-eval/` 草稿） | 按设计跑测试、三种设备截图、看图打分、保留历史、和上次比较；只报告不修改 | 草稿 |

### 不装的
- Superpowers 整套：和 agent-skills、Game Studios 重叠；这个项目里关掉，只单独挑 `verification-before-completion`。
- 官方 `product-management`、`design`、`engineering`：只当后备。
- 冒名的“superpowers”仓库、只靠安装量上榜的 skill。

## 4. 计划的基础 hook（所有项目）

1. 拦危险 git 命令（强制推送、`reset --hard`、`clean -f`、`branch -D`）。
2. 不读密钥文件，提交里有密钥就拦下。
3. 不在 worktree 里就不让改文件。
4. 出现浏览器机器语音就拦下。
5. agent 跑完自动写运行记录（带 TLDR）。
6. 每轮结束前检查：提交和推送、文档跟着代码更新、`SKILLS.md` 和实际一致、没有多出来的文档。
7. 会话开始、对话被压缩后：先读规则、wiki 目录、最新交接文档。

云端每次都是新机器，所以基础 skill 和 hook 要靠“Default”环境的启动脚本每次安装。

## 5. 还在等你的事

1. 同意加云端启动脚本（装基础 skill 和 hook），并删掉仓库里重复的 6 个基础 skill。
2. 同意安装游戏 skill，并在这个项目里关掉 Superpowers。
3. 是否把 `docs/decisions.md`、运行记录、交接文档合并到 `docs/wiki/`。
4. 看 3D 变变车的简介，告诉我孩子最喜欢什么。
5. 手机上试 2D 版：按钮大小、竖屏时天空会不会太空、想法泡泡看不看得懂、旧平板流不流畅。
6. 听一下语音和汽车声音。
