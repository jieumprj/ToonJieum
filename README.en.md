# ToonJieum (툰지음)

[한국어](README.md) · **English**

**ToonJieum is a Windows app for practicing screenwriting by turning your own scenes into webtoons.** You can start with a short scene and a few lines of dialogue, even if you’ve never written a screenplay.

Choose an art style and a panel count. AI breaks your script into panels and illustrates them. Read the script alongside the comic to see how each scene flows, then use the writing coach’s suggestions to revise the dialogue and action. Export the finished webtoon as a single vertical PNG.

[Download for Windows](https://github.com/jieumprj/ToonJieum/releases/latest) · [User guide in Korean](GUIDE.txt) · [Sign-in screen](dist/DesktopLogin.png)

![The ToonJieum workspace shows the script for “A Letter on a Rainy Day,” a four-panel webtoon, and writing feedback side by side](dist/DesktopPreview.png)

## Getting started

The app interface is in Korean. This guide includes the Korean labels for key controls.

1. Open the [latest release](https://github.com/jieumprj/ToonJieum/releases/latest). Choose the ZIP ending in `Windows-x64.zip` for Intel or AMD PCs, or `Windows-arm64.zip` for Windows on ARM.
2. Close any previous version. Extract the entire ZIP to a new writable folder and run `ToonJieum.exe`. Keep the `runtime` folder alongside the executable. The app runs in its own window and uses the [WebView2 runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution). It prompts you if installation or an update is needed.
3. Try the sample story or click **새 글** to start a new script. Basic practice mode works offline. Sign in with your ChatGPT account for AI coaching and illustration. Account permissions and usage limits apply.
4. To sign in, open the displayed OpenAI address on your phone or computer and enter the device code. If device sign-in is unavailable, select **이 PC에서 인증할 주소 받기** and open the link on the same PC.
5. Choose an art style and panel count, then click **웹툰 만들기**. If your account cannot generate images, the panel editor lets you copy the prompt (**그림 요청문 복사**) and import an image (**그림 가져오기**).

Projects live in `%APPDATA%\ToonJieum`. On first launch, ToonJieum renames older project and account folders if the destination does not exist. It preserves your custom workspace name and never merges or overwrites existing folders. Authentication data and Codex-generated files live in `%LOCALAPPDATA%\ToonJieum\codex`. **Keep this folder private. It contains sign-in credentials.**

## Backup and restore

- Before removing the app, use **백업 → 전체 작업실 → ZIP 백업 만들기**. A full backup includes scripts, panels, speech bubbles, revision history, character sheets, attached photos, style presets, and the workspace name. The default folder is `ToonJieum Backups` under Windows Documents. **폴더 변경** changes the destination for future files.
- **작품 선택** saves selected projects and optionally their linked characters. **내 인물** saves all or selected characters. ZIPs exclude login credentials and machine-specific backup settings. They are unencrypted, so store them privately.
- Choose **검사 및 복원 → ZIP 선택 및 검사** to check the file list, SHA-256 hashes, and PNGs. Only open backups you trust. Review the counts, check the confirmation box, then click **복원하기**. A full restore replaces the workspace. Partial restores update matching IDs and add missing records. Rename unrelated characters with conflicting names first.
- Each restore first saves the current workspace as a verified `ToonJieum-before-restore-…zip`. If this fails, the restore stops. To undo a restore, select this ZIP.
- **자동 백업** defaults to off. Choose hourly, daily, or weekly to back up changed data while the app is open. Overdue backups are checked at startup. Old ZIPs are retained.

## Drawing progress

The [progress screen](dist/DrawingProgress.png) shows saved thumbnails, the current scene, elapsed time, and the latest reported stage. The bar counts saved panels in the current batch. For multiple panels, the app estimates time remaining from the average duration of finished panels. Codex does not provide a percentage for an individual image.

- After 90 seconds without a stage change, a notice appears. Each Codex drawing request has an eight-minute timeout.
- Retry (**다시 시도**) from the failed panel or stop (**중단**) and keep saved panels. If only the library write failed, **저장 다시 시도** retries that write without a new generation.
- Progress also appears for single-panel redraws, Art Director revisions, and character sheets.

## Downloading a webtoon

Select **웹툰 다운로드** under the preview or **다운로드** in My Works (**내 작품**). The vertical PNG includes the title, all panels, dialogue, and narration. Unfinished panels use the practice artwork visible in the preview. Export runs locally without sign-in. Choose a destination in the Windows save dialog. The **내보내기** menu also exports the comic as PNG or the script as TXT.

## Naming your workspace

Click **이름 변경** at the top right, the pencil icon in a narrow window, or the workspace name at the top left. The name appears in the header and window title across all projects on this PC. Select **기본 이름으로** and save to restore the default.

## My Characters

- In [My Characters](dist/People.png) (**내 인물**), enter a name and add a description or photo. Select **인물 생성** for a single reference sheet showing front, side, and back views. Change the description or style and select **수정 반영** to revise the design. A new photo takes priority over the previous drawing.
- Mention a character by name in the script to use their design. Click a recognized name beneath the script to view the character. Updating a design preserves existing panels. `web/people.js` keeps drafts, approved designs, and the previous drawing separate.
- My Characters and Art Director use the Windows file picker. A separate process checks the 30 MB and 64 megapixel limits and saves a PNG with a maximum long edge of 1,280 pixels. Cancelling or failing to convert a photo preserves the previous reference.
- Storyboarding uses descriptions. Illustration uses descriptions and reference sheets. Original character photos are sent only when generating or revising that character. A panel can reference up to four characters, prioritizing names in the scene. A matching project character can override clothing and colors while keeping the shared design.
- Run `node tests/people.cjs` to test name matching, reference selection, and photo handling.

## Speech bubbles and tails

- Use **말풍선 추가** in the [panel editor](dist/Bubble.png) or storyboard editor to add multiple bubbles. Each line allows up to 45 characters. Saving skips empty lines.
- Drag bubbles independently. If they overlap, click a numbered dialogue field to select a bubble. Drag the purple handle to move the base of its tail and the orange handle to adjust direction and length. You can also choose a direction, automatic placement, or no tail.
- Editing runs locally. Saved positions appear in PNG exports. Selection outlines and handles appear only in the editor. Run `node tests/bubble.cjs` to check dialogue and tail placement.

## Art styles and storyboards

Select **전체 12종** to compare [12 art styles](dist/Styles.png). Offline previews can differ from AI illustrations. The [storyboard editor](dist/Storyboard.png) provides an expanded **공통 인물과 배경** field for characters and backgrounds shared across panels.

## Art Director

- In [Project Style](dist/Director.png), analyze a reference image and adjust palette, linework, coloring, lighting, and mood. Save presets for reuse across projects on this PC.
- Add characters manually or find them in the script. Set clothing colors and choose face or full-body references. A request can include the original panel and up to four reference sheets.
- In [Panel Revision](dist/Retouch.png), describe changes to one or more panels in everyday language. For one panel, you can restrict the edit to a rectangle on the 1,024 × 1,024 canvas. Compare the proposal with the original before accepting it. Each panel retains up to ten previous images.
- `director.go` prepares style, character, and illustration requests. `web/director.js` manages originals, proposals, history, project settings, and shared presets. Optional fields in `library.json` link to images stored alongside your projects.

## Architecture

- `desktop_windows.go` configures the Wails window, single-instance lock, WebView2 profile, and native file dialogs. The Windows workspace opens no external browser or local web server.
- `desktop.go` and `web/desktop.js` handle messages, cancellation, sign-in guidance, and saving on exit. `main.go` handles shared operations and restricts artwork access to validated IDs. WebView2 caches data in `%LOCALAPPDATA%\ToonJieum\WebView2`.
- `codex.go` uses [Codex app-server](https://developers.openai.com/codex/app-server/) for managed ChatGPT sign-in. The app communicates over standard input and output with its own Codex profile. It keeps your separate Codex configuration and login independent.
- Each job checks the account type and opens a temporary read-only thread. Shell access, web search, plugins, and subagents are disabled. The client rejects server requests to execute tools. `ai.go` defines prompts and schemas for coaching and storyboards. Illustration checks for `codex-code-mode-host` and reads PNGs from image generation events or the dedicated Codex output folder.
- `web/app.js` manages drafts, storyboards, coaching, review, sequential drawing, pause and resume, imports, and exports. `web/art.js` draws practice artwork. `web/bubble.js` renders speech bubbles.
- See the [desktop component licenses](third_party/Desktop-LICENSES.txt), [Pretendard OFL](web/OFL.txt), and the [Codex license](third_party/Codex-LICENSE.txt) and [notice](third_party/Codex-NOTICE.txt).

## Automatic updates

Starting with v0.2, ToonJieum checks [GitHub Releases](https://github.com/jieumprj/ToonJieum/releases/latest) at startup. If you have v0.1, install the latest ZIP manually once using the instructions above.

- When a newer stable release is available, the app downloads the ZIP for the running architecture in the background. The check uses no project data, photos, or ChatGPT credentials.
- ToonJieum checks the SHA-256 digest from GitHub, the archive contents, and the executable architecture. It rechecks the extracted files before installation.
- Select **저장 후 다시 시작** to save and restart, or **종료할 때 적용** to install when you close the app normally. If you close it during download, the app retries on the next launch.
- Updates require free space and write access to the app folder. If replacement fails, the updater attempts to restore the previous files. For a manual update, close the app and extract the full ZIP to a new writable folder.

## Release management

The current version is in [VERSION](VERSION). See the [release notes](releases) for [v0.1](releases/v0.1.md), [v0.2](releases/v0.2.md), [v0.3](releases/v0.3.md), and [v0.4](releases/v0.4.md). Use patch numbers for fixes and minor versions for features. Preserve existing public tags and assets.

1. Install `go install github.com/tc-hib/go-winres@v0.3.3` and put the resulting binary on your PATH. Run `./scripts/set-version.sh 0.4.1` to update the version and Windows resources.
2. Write `releases/v0.4.1.md`, run `./build.sh`, test the UI, commit to a feature branch, and merge through a pull request.
3. Tag the release commit with `git tag -a v0.4.1 -m "ToonJieum 0.4.1"` and run `git push origin v0.4.1`. [GitHub Actions](https://github.com/jieumprj/ToonJieum/actions/workflows/release.yml) tests Windows updates on main and version tags. Only tags publish releases. Check both ZIPs and `SHA256SUMS.txt` on the release page.

Keep the archive names and paths compatible with the list in `update.go`. The updater requires a SHA-256 digest from the [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release).

## Building and testing

- Run `./build.sh` with Go 1.26 or later, a POSIX shell, curl, shasum, tar, and zip. The script runs tests and static checks, verifies the SHA-256 of the official Windows bundles for `@openai/codex` 0.180.0, and packages the GUI and runtime. End users do not need Node.js.
- For offline builds, run `go mod download` in advance. Place `win32-x64.tgz` and `win32-arm64.tgz` in `TOONJIEUM_CACHE`. The `rsrc_windows_*.syso` files contain the icon, metadata, and manifest generated by go-winres v0.3.3.
- Run `go test ./...` for local storage, session handling, generation events, image access, credential isolation, and update tests. To test a matching local Codex and Code Mode host with a temporary profile and mock server, set `TEST_CODEX` to the executable’s absolute path. These tests require no real sign-in or model calls.
- For development, keep matching Codex and Code Mode host binaries under `runtime/bin` beside the executable. Set `TOONJIEUM_DIR` to change the project folder. On non-Windows systems only, `TOONJIEUM_HEADLESS=1` starts a temporary test server. Keep its URL private.
