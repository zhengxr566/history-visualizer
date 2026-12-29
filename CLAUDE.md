# historyvisualizer.com

Astro 静态站。不定期发布历史专题（不要求一周一期），从头条或某地区的历史出发，追溯历史背景，地图（MapLibre）+ 时间轴（vis-timeline）+ 关系网络（Cytoscape）三视图联动，所有专题共享一张知识图谱。

- 专题由站长给出，Claude 负责制作（不做自动选题或定时任务）。收到专题后按 docs/weekly-prompt.md 执行；数据规范见 README.md。
- 数据在 `src/content/`：nodes（一个 YAML 一个节点，文件名即 id）、relations、weekly。结构定义在 `src/content.config.ts`。
- 新增节点前先搜索已有节点并优先复用。YAML 中的日期必须加引号。
- 每个节点必须有来源；不确定的 Wikidata QID 留空，不要猜。
- 改完数据运行 `npm run build`：会校验结构和断链。
- 浏览器端共享常量放在 `src/lib/constants.ts`（不能导入 astro:content）。
- 多语言：简体中文在根路径，繁体中文在 `/zh-hant/`（不单独维护内容：src/middleware.ts 用 OpenCC 把简体页面整体转换，用词修正在 src/lib/hant.ts），日语在 `/ja/`。页面实现在 `src/views/`，`src/pages/` 和 `src/pages/ja/` 只是薄包装；界面文案全部在 `src/lib/i18n.ts`，不要在页面里写死中文。日语内容翻译放在 `src/content/ja/`，缺失时回退中文。
- MapLibre 的 worker 通过 `?worker&url` 显式指定（见 triple-view.ts），不要删。
