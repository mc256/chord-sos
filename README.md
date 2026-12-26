# Chord SOS · 琴序

A local, editable D3.js piano chord trainer. This folder contains the browser files used by the published app. The interface is in Simplified Chinese.

## Start on a laptop

Open this extracted folder in Codex. From a terminal in the folder, run

```sh
python3 tools/serve.py
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in a desktop browser. Press Ctrl+C in the terminal to stop the server. On Windows use `py -3 tools/serve.py`. Use `--port 8001` if the port is busy.

Python 3.9+ is sufficient for these tools. There is no package installation or build step. All browser code is bundled locally. The server only listens on the laptop's loopback address.

For a quick preview, run `python3 tools/bundle.py` and open `offline/QinXu.html` directly. The ZIP includes the generated file. For microphone practice use the local server or the published HTTPS site. Browser permissions and saved settings are specific to the origin. Audio starts after a user gesture.

## 看懂斜杠和弦与转位

在预设里选 **C · 转位与外加低音**。点卡片上的「最低音」行，可以展开查看每种排列的完整音高、实际半音距离和指法。切换到自定分解时，展开区会列出演奏顺序。

| 最低音 | 整体名称 | 转位 | 原位 → 整体 |
| --- | --- | --- | --- |
| C | C | 原位 | 047 → 047 |
| E | C/E | 第一转位 | 047 → 038 |
| G | C/G | 第二转位 | 047 → 059 |
| D | C/D | 和弦外低音 | 含低音的公式按实际音区计算 |

- 选「C 大调 · 经典四和弦」，切到「仅左手」，把第一组改成第一转位。输入 `123432` 并应用。E3、G3、C4、E4 构成 C/E，整体公式为 038，实际按键为 0·3·8·12。
- 改成双手时，左手的 C3 是最低音。整组仍为 C，右手排列单独列出。只弹部分键位时，卡片按全组最低音标注，沿用原有和弦类型。转位不会改写「编排」里的和弦。
- 在「听辨练习」选择「屏幕试弹」或使用麦克风。试着把原位 C 弹成 E3、G3、C4。弹齐三种和弦音后，反馈显示实弹 C/E，并继续提示目标八度。与真实钢琴一起使用时，延音和泛音有时会影响识别。

## 先练这三组

1. **分清键位和指法**　选「C 大调 · 经典四和弦」，点「左手示例 123432」。第一组采用 C3、G3、C4、E4 的开放排列。谱上方是从低到高的键位编号，谱下方是建议指法 5、3、2、1、2、3。点任意一列就能看相应琴键。六音可在两组三连音、3/4 或 6/8 的八分音符、4/4 的四组三连音之间切换。
2. **从三和弦叠到十三和弦**　选「双手」「标准叠置」「柱式和弦」和「三至七音 · C 到 C13」。在「编排」里输入 Bb，点「扩展 · 属系列」，再点「应用编排」。同一根音可选属、大、小三种系列。C^7 和 C⁷ 都表示 C7，含 B♭。大七和弦请用 Cmaj7，含 B。完整十三和弦展示所有叠置音，实际伴奏中常有省略。
3. **逐音练习**　选「属和弦 · 7 / 9 / 11 / 13」，在分解顺序填 123456765432 并应用。第四组依次演奏 C3、E3、G3、B♭3、D4、F4、A4，再回到 E3。键位不足时程序会补入和弦音并标记「补音」。只想听指定的几个音时可以缩短顺序。三、四音和弦在双手模式会另配左手低音，切到仅左手即可单手分解。

每组和弦名下方的排列按钮可单独指定音区和重复音。更换全局排列会统一各组。分解顺序可包含键位 1 至 8，共 1 至 16 次触键。方括号表示同弹，例如 1[23][23]。五个以上的手指编号不会出现。音域过宽或多于五个音时，单手指法用于移动手位分解，整组可分手或滚奏。开始练习时可把 BPM 调到 50。

## Try the waltz

1. Select **标准叠置**, **仅左手**, **C 大调 · 经典四和弦**, then **伴奏型 → 圆舞曲 · 3/4**.
2. In the first card, play C3 with finger 5. On beats two and three play E3 and G3 together, releasing between strikes. Finger numbers run from thumb 1 to little finger 5.
3. Use the speaker for one chord or **连奏** for the progression. Select a beat on the staff to focus on it. **转位对照** restores the side-by-side voicing diagram below the pattern.
4. Open **听辨练习 → 屏幕试弹**. Click the lower keyboard to toggle each selected key. A green check means a match. A red cross means an extra pitch. Click an extra key again to remove it.
5. For microphone practice use **听辨练习 → 校准 → 开启并校准**. Allow the microphone, wait quietly for two seconds, then play only middle C (C4) for about one second. Release it before starting. Avoid the sustain pedal. **停止收音** stops the microphone.
6. Choose **同时按键** to check each simultaneous group or **逐音检查** to play its pitches one by one. With **答对后继续**, release the keys to move to the next event. Practice waits for correct notes and release. It does not score tempo. **双手** includes the written bass.

## Develop and verify

Edit the files in `dist/` directly, then refresh the local page. Rebuild the standalone copy after edits.

```sh
python3 tools/bundle.py
node tests/run.cjs
```

The checks require Node.js 18+ and use built-in modules only. They check syntax, chord construction, slash naming, bass-dependent formulas, hand selection, finger order, voicing ranges, accompaniment events, synthetic tone detection, and a simulated microphone session. They print one known octave ambiguity. No test uses a real microphone. See [HANDOFF.md](HANDOFF.md) for the design and remaining device checks.

D3 and the music glyphs are vendored locally. Keep the licenses in `dist/NOTICE.txt` with copies. The generated offline copy includes those notices. The original hosted repository settings, account data, Git history and secrets are excluded. Local edits stay local.
