# Xiaotao Dictation · 小桃听写

> Turn every dictation slip into a well-timed next review.

**Xiaotao Dictation** is a local-first spaced-repetition notebook for primary-school dictation mistakes. It runs as a sidebar plugin in [DeepSeek Harness](https://github.com/deepseek-ai) (DSH).

Parents can type or photograph the words a child missed in dictation. Xiaotao keeps each mistake, its error history, and its next review date — then shows what was missed on each day of the calendar and what is due for dictation today. Review intervals follow a 2 → 4 → 7 → 15-day Ebbinghaus-style schedule.

![Xiaotao Dictation main window: calendar, today's mistakes, today's dictation and vocabulary list](docs/screenshot-main.png)

## Features

- **Made for primary-school dictation** — Chinese characters and words, English words, phrases and full sentences. Pinyin with tone marks is generated locally for Chinese prompts; English sentences keep their original spaces and punctuation.
- **A calendar that makes sense** — each day shows mistakes, planned dictation, completed and missed tasks. Select any day to see what was missed and what was due.
- **A review rhythm that adapts** — intervals grow 2 → 4 → 7 → 15 days. A wrong answer restarts from the next day; Sunday is a rest day. Items are marked as *mastered* after the long-term consolidation checks pass, and restart if missed again.
- **Useful vocabulary list** — filter by *recent mistakes*, *high-frequency mistakes*, *still consolidating* and *mastered*; search and sort entries; expand an item to see every result and its source.
- **Several children, one calm app** — each child has a separate word book, calendar, settings and photos. A reset-able **test child** provides a safe sandbox for trying updates without touching real data.
- **Photos and printable sheets** — import a photo of a dictation notebook and let Windows local OCR read it, then check and edit every item before saving. Print an A4 dictation sheet with prompts only (pinyin for Chinese, Chinese meaning for English, plus writing lines), or an original-text page that pairs English with Chinese meaning and Chinese characters with pinyin.
- **Local by default** — the word book, history, photos, settings and backups stay on your computer. Nothing syncs to the cloud automatically.
- **Version at a glance** — the plugin version (for example, `v1.8.0`) appears beside the page title and in the footer, and even while loading or if loading fails. When something looks wrong or outdated, note this version first.

## Install

**Requirements:** DSH desktop `>=0.3.0-rc.4` and Node.js `>=22`. The local photo-recognition path uses Windows built-in OCR, so it is currently Windows-focused.

### From the GitHub source folder (current recommended way)

```powershell
git clone https://github.com/MarsLuo/dsh-xiaotao-dictation.git
cd dsh-xiaotao-dictation

# Runtime dependencies only (needed for Chinese pinyin)
corepack pnpm install --prod
```

In DSH's plugin manager, choose to install a **local bundle / local directory**, select this folder and enable it. Then open **小桃听写** (Xiaotao Dictation) in the DSH sidebar.

The repository follows the DSH bundle format: `dsh.bundle.patch`, `dsh.client`, `exports`, bilingual `locale` metadata and an icon. The repository is tagged with the `dsh-plugin` GitHub topic so compatible DSH plugin directories can discover it.

### First run

1. Choose a child under **正在为谁记录** (*recording for whom*). If you want to try a feature before using it with a child's real word book, switch to **测试孩子** (*test child*), which can be reset at any time.
2. Click **＋ 录入错词** (*add a mistake*). Choose English or Chinese, then type the items or upload a photo.
3. Starting tomorrow, open any calendar day with a *听* (listen) badge and press **答对** (correct) or **又错了** (wrong again) for each item in the day's dictation list.
4. To prepare a paper test, click **打印听写单** (*print dictation sheet*), check the prompts, then save and confirm in the browser's real print dialog. To read together first or keep an answer key, click **打印原文** (*print originals*) beside it, check the meanings and pinyin, then print.

## Good to know

### Input

- **English**: separate multiple entries with `|` or a new line. Sentences keep their internal spaces, commas and punctuation.
- **Chinese**: separate characters/words with commas, the Chinese enumeration comma `、`, semicolons or new lines.
- **Photos**: supported formats are JPG, PNG, WEBP, BMP, GIF and TIFF (up to 20 MB each). Windows local OCR is the default and never uploads photos. Recognised items always enter an editable checklist first.
- Optional OCR fallback: only if enabled in settings and local OCR finds no usable text, the photo is sent to an OpenAI-compatible vision endpoint you configure through `DSH_DICTATION_OCR_URL`, `DSH_DICTATION_OCR_API_KEY` and `DSH_DICTATION_OCR_MODEL`. Without these variables the online option stays disabled.

### Review rules in brief

- New mistakes start tomorrow; no dictation on Sunday, and anything landing on Sunday moves to Monday.
- Correct answers grow the gap 2 → 4 → 7 → 15 days and then keep the 15-day interval. After the long-term checks, an item is marked mastered and stops being scheduled automatically. A later wrong answer starts it again.
- Wrong answers restart from the next day and add to the error count.
- Missed items roll forward and are never silently lost. The *backfill yesterday* action applies only to tasks that were planned and missed yesterday; a backfilled correct answer is recorded for yesterday and its next gap starts from today, while a backfilled wrong answer reschedules from tomorrow.
- Each subject has a daily cap (defaults: 20 English, 30 Chinese). Once the cap is reached the day's fixed list does not pull in more items after a result is marked.
- Only a mistake first entered **today** and not yet reviewed can be deleted from today's mistake list; the server enforces the same rule. Past mistakes keep their history.

### Printing

Two printouts are available for each day with dictation tasks. The dictation sheet intentionally hides the original words: Chinese questions show only pinyin (editable, with one-click restore to the generated reading) in a three-column layout with writing lines, and English questions show only a concise Chinese meaning. **Print originals** produces a two-column answer-and-reading page with no writing lines: every English item is printed together with its proofread Chinese meaning, and every Chinese item with its proofread tone-marked pinyin. Missing prompts are flagged and block printing.

Both printouts use FangSong without bolding. All font sizes are enlarged by two Chinese type-scale steps from the previous version (roughly 30% larger overall), including titles, prompts, labels and footers.

The A4 layout is compact: page margins, the title bar, item gaps and line spacing are tightened while keeping the enlarged type and the full height of every writing line. With the 14 mixed items from the preview, both the dictation sheet and the originals page now fit on one sheet; the end of the English originals page no longer spills onto a second page.

The two printouts share one proofreading dialog. When it opens, any missing English meanings are generated through the DSH default model; only those English items are sent to that model, and existing meanings are reused. Prompts are automatically saved locally after a short pause and validated before printing.

For full details about automatic prompt saving, print-preview files and every review rule, see the [Chinese README](README.md).

### Data and privacy

Default data directory on Windows:

`%USERPROFILE%\.dsh\plugin-data\dictation-review\`

`workspace.json` stores the child list and selection; each child has its own `children/<child-id>/state.json` and `uploads/` folder. The internal folder and API slug remain `dictation-review` for compatibility with early versions. Use **设置与备份 → 导出备份 / 从备份恢复** to move one child's data; backup contains only the currently selected child. The data directory can be overridden with `DSH_DICTATION_DATA_DIR`.

This plugin is an ordinary DSH bundle with no frontend build step. `client.js` is a single React `createElement` module with embedded styles; the host registers local routes under `/api/dictation-review`. Tests are plain Node assertion scripts:

```powershell
corepack pnpm install
corepack pnpm test
```

## License

[MIT](LICENSE) © 2026 MarsLuo. Pinyin is generated by [pinyin-pro](https://github.com/zh-lx/pinyin-pro); local OCR uses Windows built-in capabilities.

— [中文完整说明](README.md)
