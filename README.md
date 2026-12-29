# historyvisualizer.com

不定期选一条重大头条或一个地区，追溯它的历史背景，用**地图、时间轴、关系网络**三视图联动呈现，并把所有专题接入同一张可持续扩展的历史知识网络。

## 本地运行

```powershell
npm install
npm run dev        # http://localhost:4321
npm run build      # 输出到 dist/，同时校验全部数据
```

## 目录结构

```
src/
  content/
    nodes/        知识图谱节点，一个 YAML 文件 = 一个节点，文件名即 id
    relations/    关系，每个文件一组（通常按专题分文件）
    weekly/       每周专题（Markdown）
    ja/           日语翻译：nodes/、relations/、weekly/，结构与上面对应，只含译文
  content.config.ts   数据结构定义与校验规则
  lib/
    constants.ts  节点类型、关系类型、颜色
    i18n.ts       界面文案、标签、日期格式（中文 / 日语）
    graph.ts      读取图谱（按语言合并译文）、取子图、校验断链
  components/
    TripleView.astro + triple-view.ts   地图 / 时间轴 / 网络 三视图联动
  views/          页面实现（首页、专题、节点、知识网络、关于），接收 lang 参数
  pages/          路由：中文在根路径，日语在 ja/ 下，都只是调用 views/ 的薄包装
```

日语页面在 `/ja/` 下。缺少翻译的节点或关系回退显示中文；没有翻译的专题不会出现在日语专题列表中。

## 数据规范

### 节点 `src/content/nodes/<id>.yaml`

| 字段 | 必填 | 说明 |
|---|---|---|
| `kind` | ✅ | `event` 事件 / `person` 人物 / `organization` 组织 / `place` 地点 / `concept` 概念 |
| `title.zh` / `title.en` | ✅ | 中英文标题 |
| `start` / `end` | | `"1869"`、`"1869-11"`、`"1869-11-17"`，公元前写 `"-0221"`。**必须加引号** |
| `location` | | `{ name, lat, lng }`，有坐标才会出现在地图上 |
| `summary` | ✅ | 2–3 句中文摘要 |
| `significance` | | 一句话历史意义（写判断，不复述经过） |
| `background` | | 2–3 段背景叙述，段落之间空一行 |
| `keyFacts` | | 3–4 条可核查的关键事实 |
| `tags` | | 标签数组 |
| `wikidata` | | Wikidata QID（如 `Q362`），用于去重；不确定就留空 |
| `sources` | ✅ | 至少一个 `{ title, url }` |

没有 `significance` 和 `background` 的节点视为内容不足：页面照常生成，但带 `noindex`，也不进 sitemap（见 `src/lib/thin-nodes.mjs`）。

**id 命名**：小写英文 + 连字符，如 `suez-crisis`、`ferdinand-de-lesseps`。新增前先搜索 `src/content/nodes/` 是否已有同一事件，**优先复用已有节点**，网络才能越织越密。

### 关系 `src/content/relations/<专题>.yaml`

```yaml
relations:
  - { from: suez-canal-nationalization, to: suez-crisis, type: caused }
  - from: yemeni-unification
    to: houthi-insurgency
    type: context
    confidence: debated        # 学界有争议时标注，网络图显示为虚线
    strength: background       # direct 直接作用 / contributing 促成因素 / background 背景因素
    mechanisms: [political, social]  # political economic military ideological legal geographic technological social
    note: 一句话说明这条关系
    analysis: >-               # 2–3 句说明作用机制：A 怎样影响 B、在什么条件下
      ……
    source: https://...        # 可选
```

两端都是有日期的事件时，页面会自动显示时间间隔。

关系类型（方向都是 from → to）：

| type | 含义 | 示例 |
|---|---|---|
| `caused` | from 直接导致 to | 国有化 → 苏伊士危机 |
| `led_to` | from 逐步演变为 to | 叛乱 → 夺取首都 |
| `precedent` | from 是 to 的历史先例 | 1967 年关闭运河 → 红海危机 |
| `reaction_to` | from 是对 to 的回应 | 沙特介入 → 胡塞夺取萨那 |
| `part_of` | from 属于 to | 曼德海峡 → 咽喉要道 |
| `involved` | from（人物/组织/地点）参与了 to | 纳赛尔 → 国有化 |
| `context` | from 是 to 的背景 | 英国购股 → 1882 年战争 |

构建时会自动检查：关系两端的节点必须存在，日期格式必须正确，每个节点必须有来源，因果链的相邻节点之间必须有关系。

### 每周专题 `src/content/weekly/<年>-w<周>-<主题>.md`

```yaml
---
title: 专题标题
headline: 头条一句话
publishDate: 2026-12-12      # 实际发布日期，不能晚于今天
summary: 1–2 句导语
focus: red-sea-crisis       # 页面打开时默认选中的节点
nodes: [ ... ]              # 本期展示的节点 id（可以包含往期已有的节点）
keyQuestion: 本期的核心问题
takeaways: [ ... ]          # 3–5 条要点
chains:                     # 3–4 条因果链；相邻节点之间必须已有关系，否则构建失败
  - title: 链的标题
    nodes: [a, b, c, d]
    analysis: 这条线索整体揭示了什么
perspectives:               # 各相关方立场，客观转述
  - { label: 相关方, view: 立场 }
periods:                    # 时间地图的时期分段，按 from 升序，每段到下一段开始为止
  - { title: 时期名, from: 1897 }
hideSimplified: true        # 可选：涉及中共敏感话题时不出简体版（只有繁体、日语）
draft: true                 # 草稿只在 npm run dev 中可见
---
正文（Markdown）……
```

## 专题制作流程

没有定时任务或自动选题，每期专题都由站长决定，再交给 Claude 制作。

1. **站长给出专题**：一句话说明头条，最好附上 1–2 个新闻链接；也可以说明想侧重的角度。
2. **Claude 制作**：往回追溯 3–5 层，新增或复用节点、写关系文件和专题文章，设 `draft: true`，确认 `npm run build` 通过，并列出需要人工核查的事实。
3. **站长核查**：逐条打开来源核实事实和日期，检查争议性表述是否中立。
4. **发布**：改为 `draft: false`，提交并推送，自动部署。

Claude 的制作规范见 [docs/weekly-prompt.md](docs/weekly-prompt.md)。

## 部署

推荐 Cloudflare Pages 或 Vercel：连接 Git 仓库，构建命令 `npm run build`，输出目录 `dist`，再把 historyvisualizer.com 绑定到项目上。每次推送都会自动部署，PR 会生成预览链接，方便发布前核查。

## 后续可扩展

- 节点页从 Wikidata 自动补充图片、坐标和日期
- 历史疆界底图（按年份切换），可参考 historical-basemaps 项目
- 全站搜索（Pagefind）、按地区/时代/标签筛选
- 英文版（数据里已经有 `title.en`）
- RSS 和 newsletter
