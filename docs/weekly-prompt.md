# 专题制作规范（给 Claude）

站长只需给出专题，例如"做一期：[一句话描述头条]，参考 [新闻链接]"。不做自动选题或定时生成。
收到专题后，Claude 按以下要求制作。示例见 `src/content/weekly/2026-w49-red-sea-suez.md` 和 `src/content/relations/red-sea-suez.yaml`。

## 1. 复用与追溯

1. 先读 README.md 了解数据规范，再浏览 `src/content/nodes/`，列出可以复用的已有节点。
2. 从头条往回追溯 3–5 层历史背景，覆盖 15–30 个节点，包含事件、关键人物、组织、地点和概念。也要包括头条之后的各方回应（如制裁、军事行动、外交斡旋）。

## 2. 节点（`src/content/nodes/`）

- 每个节点至少一个可靠来源（维基百科、百科全书、学术或权威媒体），日期和坐标要准确，不确定的 Wikidata QID 留空。
- 本期的核心节点（头条事件、主要历史转折、关键概念，约 8–12 个）补充深度字段：
  - `significance`：一句话说明它为什么重要，写判断而非复述经过；
  - `background`：2–3 段背景叙述，段落之间空一行；
  - `keyFacts`：3–4 条可核查的关键事实。
- 既没有 `significance` 也没有 `background` 的节点页会加 noindex、不进 sitemap（规则见 `src/lib/thin-nodes.mjs`）。希望被搜索引擎收录的节点，至少要写其中一项。
- 不确定的数字不要写；写概数（"约半年""一到两周"）时要有来源支撑。

## 3. 关系（`src/content/relations/<专题名>.yaml`）

- 每条关系都填 `mechanisms`（政治/经济/军事/意识形态/法律/地理/技术/社会，可多选）。
- 因果类关系（caused、led_to、context、precedent、reaction_to）还要填：
  - `strength`：direct 直接作用 / contributing 促成因素 / background 背景因素；
  - `note`：一句话说明关系；
  - `analysis`：2–3 句说明**作用机制**（A 是怎样影响 B 的、在什么条件下），而不是重复两个事件的内容。
- 学界有争议的因果判断标 `confidence: debated`，并在 analysis 里写明争议点。
- 尽量把新专题和往期节点连起来，这是知识网络的价值所在。

## 4. 专题文章（`src/content/weekly/<年>-w<周>-<主题>.md`，设 `draft: true`）

frontmatter 中的分析字段：

- `keyQuestion`：本期要回答的一个核心问题，读者看到就想知道答案。
- `takeaways`：3–5 条要点，每条都是一个结论。
- `chains`：3–4 条因果链，每条 4–6 个节点，从不同维度通向头条（如地理、制度/法律、内部冲突、历史先例）。链中相邻节点之间必须已有关系（任一方向），否则构建失败。每条链写一段 `analysis`，说明这条线索整体揭示了什么。
- `perspectives`：4–6 个相关方的立场，各用一两句客观转述，不加评价；包括受影响但非冲突方的群体。

- `periods`：时间地图的时期分段，4–6 段，与正文的"层"大致对应，按起始年份升序：`- { title: 时期名, from: 年份 }`，每段到下一段开始为止。专题页的时间条按这些时期着色分段，播放时按时间顺序经过本期所有带日期的节点（人物除外）。
- `hideSimplified: true`：专题涉及中共敏感话题时设置（如台湾地位、两岸关系、新疆、西藏、香港、六四、中国领导人等）。设置后不生成简体中文专题页，也不在简体首页和专题列表中出现；繁体、日语照常，节点页和知识网络不受影响。拿不准时在收尾时请站长决定。

正文结构：头条 → 分析框架（区分触发因素与结构条件）→ 分层追溯（每层一个小标题）→ 对比表（与历史上的同类事件比较）→ 延伸思考。语言简明、立场中立，涉及争议的话题并列不同观点。

## 5. 日语版（`src/content/ja/`）

中文版完成后，同一期制作日语翻译。翻译只包含文字，结构字段（日期、坐标、节点列表、关系类型、因果链的节点）不重复写：

- 节点：`ja/nodes/<id>.yaml`，文件名与中文节点相同；字段 `title`、`location`（地名）、`summary`、`significance`、`background`、`keyFacts`、`tags`。本期新增的节点都要翻译；复用的旧节点若已有翻译则跳过。
- 关系：`ja/relations/<专题名>.yaml`，每条写 `from`、`to` 以及 `note` / `analysis` 的译文。
- 专题：`ja/weekly/<与中文相同的文件名>.md`，翻译 `title`、`headline`、`summary`、`keyQuestion`、`takeaways`、`perspectives`，`chains` 按原文顺序只写 `title` 和 `analysis`，`periods` 按原文顺序只写 `title`，再加正文译文。

用词遵循日语的通行译名（例：苏伊士运河危机 → スエズ危機（第二次中東戦争），胡塞武装 → フーシ派），不要逐字照搬中文汉字词。构建时会检查译文是否都能对应到原文。

## 6. 收尾

运行 `npm run build` 确认通过，然后列出：新增节点、复用的旧节点、所有需要站长人工核查的事实（尤其是日期、数字、因果判断和标为 debated 的关系），以及本期是否设了 `hideSimplified`。

不要自行把 draft 改为 false，也不要提交或推送。
