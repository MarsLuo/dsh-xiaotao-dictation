# 小桃听写 · 听写记忆本

> 把每次听写写错的字词，变成刚刚好的下一次复习。

**Xiaotao Dictation** 是一个运行在 [DeepSeek Harness](https://github.com/deepseek-ai)（DSH）里的本地听写错词本。孩子听写完，家长拍下错题或手动录入；小桃会记住每个错词、错误时间和下一次听写日期，用艾宾浩斯间隔复习把「今天错了什么」和「今天该听写什么」安排清楚。

![小桃听写主界面：记忆日历、今日错词、今日听写与生词本](docs/screenshot-main.png)

## 亮点

- **适合小学生**：中文生字词和英语单词、短语、完整句子分开记录；中文自动生成带声调的拼音，英语句子保留原来的空格和标点。
- **日历一眼看懂**：每天标出错词、听写计划、已完成和漏做；点任意一天，就能看到当天错了什么、当天要听写什么。
- **复习有依据**：按遗忘曲线安排 2 → 4 → 7 → 15 天的复习节奏，周日休息；答错次日重来，连续答对可标记已掌握。
- **随时看清重点**：生词本支持「最近错」「高频错」「巩固中」「已掌握」筛选、搜索和排序，展开能看每次错误与答对的历史。
- **一家多个孩子**：每个孩子有独立的词库、日历、设置和照片；另有隔离的「测试孩子」供升级/试用新功能，可一键重置，不碰真实数据。
- **照片与打印**：支持上传听写本照片并在本机识别；可把当天听写安排打印成带拼音/中文释义和书写横线的 A4 听写单。
- **数据只在本机**：词库、日志、照片和设置都保存在当前电脑，不随插件自动上传云端；可随时导出/恢复备份。

## 安装到 DSH

**环境要求**：DSH 桌面版 `>=0.3.0-rc.4`，Node.js `>=22`。本插件主要面向 Windows（本机照片识别使用 Windows 自带 OCR）。

### 从 GitHub 源码目录安装（当前推荐）

```powershell
git clone https://github.com/MarsLuo/dsh-xiaotao-dictation.git
cd dsh-xiaotao-dictation

# 仅安装运行时依赖（中文拼音生成需要 pinyin-pro）
corepack pnpm install --prod
```

然后在 DSH 的插件管理中选择**安装本地 bundle / 本地目录**，选中这个 `dsh-xiaotao-dictation` 目录并启用。启用后，打开 DSH 左侧栏的 **小桃听写** 即可使用。

> 本仓库已按 DSH 插件 bundle 规范提供 `dsh.bundle.patch`、`dsh.client`、`exports`、中英文 locale 和图标。若你的插件市场已收录它，也可以在市场中搜索 **小桃听写**（仓库主题：`dsh-plugin`）。

### 第一次使用

1. 在页面顶部「正在为谁记录」中选真实孩子；不确定新功能是否适合时，先切到「测试孩子」试用。
2. 点 **＋ 录入错词**：选择「英语词句」或「汉语生字词」，手动输入或上传照片识别结果。
3. 从明天起，点日历上带「听」标记的日期，在「当天听写安排」里逐题点「答对」或「又错了」。
4. 想打印一张听写单？点当天安排右上角的 **打印听写单**，校对提示后在浏览器打印预览里确认并打印。

## 使用说明

### 1. 录入错词

- **手动输入**：
  - 「英语词句」每条可以是一个单词、短语或完整句子，多条用 `|` 或换行分隔；句子里的空格、逗号和标点会保留，不会被拆成单个单词。
  - 「汉语生字词」用逗号、顿号、分号或换行分隔。
  - 同一天重复录入只记一次。
- **照片识别**：选择或拖入听写本、作业或试卷的照片，点「上传并识别」。识别结果先进入可编辑清单，可逐项核对、取消勾选、修改或补一行，再点「记录所选错词」。照片里的英语句子不需要写 `|`：一行含句末标点时会保留为整句。
- 新录入的错词默认从**次日**开始第一次听写。

### 2. 记忆日历与当天听写

- 每天用颜色和小标记显示错词、听写计划、已完成和漏做。点任意一天，下方分别显示「当天错了什么」和独立的「当天听写安排」。
- 今天到期的任务可以直接点「答对」或「又错了」，结果会立即保存并重排下一次日期；卡片采用紧凑的横向多列布局。
- 未来的听写安排是预计计划，会随着每天的实际完成情况滚动顺延；漏做的任务不会丢。
- **补录昨天的听写**：如果昨天漏做了、但其实已经听写过，点日历里的昨天，在「漏做」的任务旁点「补录答对」或「补录答错」。只有昨天听写计划里的漏做词可以补录；结果记回昨天，下一次听写从今天重新计算。如果这个词今天已有新的听写结果、不是昨天的计划任务，或今天才新录入，就不能补录。
- **删除当天误录**：今天错词列表中，属于今天新录入且尚未开始复习的词条右上角会出现删除按钮。确认后只删除该词条、今天的错词记录和它的未来复习安排；其他词、历史记录和照片不受影响。过去录入的词（即使今天再次答错）以及已开始复习的词没有删除入口，服务端也会拒绝删除。

### 3. 生词本

- 按科目展示全部错词，支持搜索、排序及「最近错」「高频错」「巩固中」「已掌握」筛选。
- **最近错**：默认最近 7 天内又出错过（天数可在设置里修改）。
- **高频错**：累计答错次数的阈值（默认 ≥ 2 次，可在设置里修改）。
- 展开词条可以查看每次出错/答对的时间和来源。生词卡片使用横向双列布局，较长句子自动换行。

### 4. 设置与备份

- 在「设置与备份」中可以修改英语/语文每天听写上限（默认 20 / 30）、最近错天数、高频错误阈值、照片识别方式，以及导出/恢复备份。
- 备份只包含**当前选中的孩子**；「从备份恢复」会整体替换当前孩子的词库、记录和照片，操作前会再次确认。清理、卸载或换电脑前，请先为每个需要保留的孩子分别导出备份。

## 打印听写单

有听写安排的日期会出现 **打印听写单** 按钮。它只影响打印提示，不改动词库原词，也不会触发或记录听写结果。

- 打印准备页左侧可校对每道题的提示，右侧是按 A4 纵向排版的三栏预览。底部点「保存并打印」后，会通过系统默认浏览器打开独立打印页面并自动进入**真实打印预览**，可在其中选择打印机、纸张、方向和页边距。DSH 桌面壳自带的 Electron 打印窗口不支持页面预览，因此不再使用它。
- 打印单保留标题、日期、孩子姓名、统计和页脚，但**不显示原词**：中文题只显示带声调的拼音，英文题只显示中文释义，每题下方留一条书写横线。英语句子题和单个词一样只显示中文释义，不露出原句。打印单使用仿宋字体，不加粗，题目旁不显示作答小方格。
- **中文题**：用 `pinyin-pro` 在本机生成带声调拼音，并用空格分开读音。多音字或自动结果不合适时可直接修改；点「恢复自动」可还原。
- **英文题**：打开打印准备页时，会用 DSH 当前配置的默认模型把当天缺少中文释义的英语词句自动翻译为简洁的中文提示；该次生成会把**这些英语词句**（包括完整句子）提交给当前模型服务。已有释义会直接复用，不会重复请求。没有可用模型、请求失败或结果不合要求时，可手动填写或点「重试缺失项」。
- 填写或自动补全的提示通过格式检查后，停止输入约 0.65 秒就会**自动保存到本机**；关闭窗口前也会保存尚未保存的有效修改。保存失败时内容会保留在页面并显示原因，不会直接丢掉。
- 确认打印前，提示若出现原词、拼音栏出现汉字、为空或过长，界面会标出问题并阻止打印。保存的拼音和中文释义存在当前孩子的本机数据里，导出备份时会一并带走。
- 生成的浏览器打印页面只写在本机临时目录 `dsh-xiaotao-dictation-print`（或环境变量 `DSH_DICTATION_PRINT_DIR` 指定的目录），最多保留最近 12 份，不会上传云端。

## 复习规则

- 新录入的错词从**明天**开始第一次听写；**周日不听写**。
- 答对后，下次间隔按 2 → 4 → 7 → 15 天逐步拉长；进入 15 天长期阶段后保持每 15 天一次。
- 从最近一次错误算起连续答对 8 次视为「已掌握」：进入长期阶段后的第一次 15 天检查只算进入长期，不计入巩固次数；之后连续 3 次每 15 天全对才标记为已掌握并停止自动排期。之前答对过、中间漏做或答错都不会跳过这个规则。掌握之后如果再次答错，会重新开始复习。
- 答错后从**次日**重新开始，并累计错误次数。
- 漏做的词会在之后的实际完成日顺延安排；未补录、直接补做答对时，下一次间隔按**实际完成日期**计算。
- **补录**只针对昨天的漏做任务，结果归到昨天：补录答对时，下一次听写按从今天起算的答对间隔安排（第一次为今天后第 2 天）；补录答错时错误次数加一，从明天起重新安排。已被今天新结果取代的词不能补录；补录后该词不再以逾期任务占用今天名额，今天的安排按每日上限重新排定。
- 每天每个科目有上限，超出的到期词自动顺延，不会丢失。达到上限后，当天名单是固定的：标记答对或答错（包括「又错了」）都不会把后面的词补进当天名额；答错的词仍保留在当天结果中，并从次日重新进入复习排期。
- 如果按间隔算出的下次听写日或顺延后落在**周日**，会移到**周一**；周日不排听写，当天原本到期的词也放到周一。
- 日历默认按 `Asia/Shanghai` 时区的本地日期归类；可以用 `DSH_DICTATION_TZ` 修改默认时区。

## 多个孩子与测试区

- 页面顶部的「正在为谁记录」显示所有孩子及词条数，点击名字即可切换。日历、错词、听写、生词本、搜索、设置和照片都会切到所选孩子自己的数据，互不影响。
- 点「管理孩子」可以新增、重命名或删除孩子（最多 12 个）。新孩子从空词本开始并自动切换；名字不能重复。删除前会确认，删除后该孩子的词库、听写记录、设置和照片会从本机永久移除。
- **测试孩子**是固定的验证位置：名字固定，不会在升级时接收真实词本，可以随时在「管理孩子」里点「重置测试区」清空（有确认提示），不影响任何真实孩子。试用新功能时建议先切到测试孩子。
- 备份只包含当前孩子，设置也只随当前孩子保存。

## 照片识别说明

- 支持 JPG、PNG、WEBP、BMP、GIF、TIFF，单张不超过 20 MB。
- 默认使用 **Windows 自带的本机 OCR**（英语 `en-US`、中文 `zh-Hans-CN`），不上传云端；原图仅保存在本机。
- 本机 OCR 对印刷体、字迹清晰的拍照效果最好；连笔、潦草手写、反光、倾斜的照片可能识别不全。因此识别结果始终先进入可编辑清单，确认后再保存；识别不理想时可以直接手动补录。
- 英语照片里，带句末标点（`.`、`?`、`!`）的行会按完整句子保留，一行有多句时按句拆开，开头题号（如 `1.`）会自动去掉；没有句末标点的词表仍按单词拆分。识别结果在保存前都能修改或取消勾选。
- 可选的「在线兜底」：只有设置里启用、且本机识别没有提取到可用文字时，才会把照片发给你自己配置的 OpenAI 兼容视觉接口。需要给 DSH 进程设置以下环境变量（修改后重启 DSH 生效）：
  - `DSH_DICTATION_OCR_URL`：完整的 `chat/completions` 接口地址；
  - `DSH_DICTATION_OCR_API_KEY`：接口密钥；
  - `DSH_DICTATION_OCR_MODEL`：支持图片输入的模型名。
- 没有配置上述环境变量时，界面中的在线选项保持禁用，这是正常现象。

## 本地数据与隐私

默认数据目录（Windows）：

`%USERPROFILE%\.dsh\plugin-data\dictation-review\`

- `workspace.json`：孩子名单、顺序、测试区标记和当前选中的孩子。
- `children\<child-id>\state.json`：该孩子的词库、学习记录、设置和照片索引。
- `children\<child-id>\uploads\`：该孩子上传的错题原图。

可用环境变量 `DSH_DICTATION_DATA_DIR` 指定其他数据目录。为了兼容早期版本，数据目录和 API 路径保留 `dictation-review` 标识；产品对外名称是 **小桃听写**。

数据只在本机，不会自动同步云端。建议定期用「设置与备份 → 导出备份」保存 JSON 备份。清理、卸载插件或更换电脑前，请先为每个需要保留的孩子导出备份。

## 技术结构

本插件是普通 DSH bundle，无需前端构建：`client.js` 使用 `window.__ModuleLoader__.load` 和 `React.createElement`，样式内嵌在同一个文件中；后端由 DSH 的 `webServer` 服务挂载本地接口。

| 文件 | 作用 |
| --- | --- |
| `core.js` | 纯复习算法、状态迁移、日期安排和标签判断 |
| `store.js` | 单孩子 JSON 持久化、事件记录、照片、提示/释义与备份 |
| `workspace.js` | 多孩子工作区、旧数据迁移、当前孩子切换与测试区重置 |
| `index.js` | Cordis/DSH 宿主入口、`/api/dictation-review` 本地 HTTP 路由 |
| `client.js` / `client.css` | DSH 侧边栏 UI、内嵌样式、打印页生成 |
| `prompts.js` | 打印用拼音生成、提示校验与存储归一化 |
| `translate.js` | 用 DSH 默认模型为打印用英语题生成中文释义 |
| `print-preview.js` | 写本地打印临时文件并交系统默认浏览器打开 |
| `ocr.js` / `ocr-win.ps1` | Windows 本机 OCR 与可选在线兜底 |
| `locale/`、`icon.svg` | 中英文插件元数据与图标 |

### 开发与测试

```powershell
corepack pnpm install

# 逐项运行测试（独立断言脚本，不依赖 node --test）
node tests/core.test.mjs
node tests/store.test.mjs
node tests/workspace.test.mjs
node tests/backfill.test.mjs
node tests/api.test.mjs
node tests/print.test.mjs
node tests/print-preview.test.mjs
```

也可以运行 `pnpm test`。测试覆盖复习间隔、掌握规则、多孩子隔离与迁移、每日上限/补录资格、删除边界、打印提示校验、浏览器打印页安全与临时文件清理。人工验证界面时请使用「测试孩子」，用完可重置测试区。

## 许可与致谢

- 采用 [MIT License](LICENSE) 开源。
- 艾宾浩斯间隔复习的产品灵感来自家长日常听写陪伴；实现、设计和错误都算在作者 [MarsLuo](https://github.com/MarsLuo) 头上。
- 拼音由 [pinyin-pro](https://github.com/zh-lx/pinyin-pro) 生成；本机 OCR 使用 Windows 自带能力。

## English quick start

**Xiaotao Dictation** (小桃听写) is a local-first spaced-repetition dictation notebook for primary-school children, built as a [DeepSeek Harness](https://github.com/deepseek-ai) Web plugin.

- Record Chinese characters/words and English words, phrases or full sentences by typing or from a photo.
- Review today's mistakes and today's dictation list from a colour-coded calendar.
- Relax: mistakes are rescheduled using 2 → 4 → 7 → 15-day intervals; Sunday is a rest day.
- See recent mistakes, high-frequency mistakes, items still being consolidated, and mastered items in the vocabulary list.
- Keep separate books for several children, with a reset-able test child for trying updates safely.
- Print a clean A4 dictation sheet: Chinese prompts show pinyin only, English prompts show Chinese meaning only; answers never appear on the sheet.
- All data stays on this computer. Nothing is automatically uploaded to the cloud.

**Install from source**: clone this repository, run `corepack pnpm install --prod`, then add the folder as a local bundle in DSH's plugin manager and enable it. Click **小桃听写** in the DSH sidebar. Requires DSH `>=0.3.0-rc.4`, Node.js `>=22`, and for the best experience Windows 10/11 with DSH desktop.

Read the [Chinese manual above](#使用说明) for the full features and data/backup notes. See [LICENSE](LICENSE) for the MIT license.
