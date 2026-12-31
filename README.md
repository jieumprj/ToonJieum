# 툰지음 (ToonJieum)

Wails와 Microsoft WebView2로 기존 화면을 표시하는 Windows 데스크톱 앱입니다. [사용 안내](GUIDE.txt) · [작업실](dist/DesktopPreview.png) · [로그인 화면](dist/DesktopLogin.png)

## 실행

- [최신 릴리즈](https://github.com/jieumprj/ToonJieum/releases/latest)에서 Intel·AMD PC는 `Windows-x64.zip`으로 끝나는 파일을, ARM 기반 PC는 `Windows-arm64.zip`으로 끝나는 파일을 받으세요. 모든 파일을 같은 폴더에 풀고 ToonJieum.exe를 실행합니다.
- 이전 버전은 종료한 후 새 폴더에 배포본 전체를 풀어 사용합니다. 앱은 자체 창에서 실행되며 외부 브라우저를 실행하지 않습니다. [WebView2 런타임](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)이 필요하며, 설치나 업데이트가 필요한 경우 동의 후 설치를 진행합니다.
- 새로 로그인할 때는 휴대폰이나 PC에서 표시된 OpenAI 주소를 직접 열어 기기 코드를 입력하세요. 기기 인증이 제한된 경우 ‘이 PC에서 인증할 주소 받기’로 같은 PC에서 직접 인증할 수 있습니다. [Codex 관리형 로그인](https://developers.openai.com/codex/app-server/)을 사용하며 계정의 사용량과 권한이 적용됩니다.
- 첫 실행 때 기존 작품과 계정 폴더의 이름을 각각 `ToonJieum`으로 변경합니다. 대상 폴더가 이미 있으면 그 폴더를 사용하며 두 폴더를 자동으로 합치거나 덮어쓰지 않습니다. 사용자 지정 작업실 이름은 유지됩니다. 작품 저장 위치는 `%APPDATA%\ToonJieum`입니다. 인증과 Codex 생성 파일은 별도의 %LOCALAPPDATA%\ToonJieum\codex 아래에 있습니다. 이 폴더에는 민감한 인증 정보가 있으므로 외부에 공유하지 마세요.
- 그림 생성이 지원되지 않으면 컷 편집에서 ‘그림 요청문 복사’와 ‘그림 가져오기’를 쓸 수 있습니다. 기본 연습 모드는 오프라인에서 동작합니다.

## 웹툰 다운로드

미리보기 아래 ‘웹툰 다운로드’ 또는 ‘내 작품’의 ‘다운로드’를 누르면 각 작품의 제목, 모든 컷, 말풍선과 내레이션이 세로형 PNG 한 장으로 저장됩니다. 미완성 컷은 현재 미리보기의 연습 그림을 사용합니다. 다운로드는 로그인 없이 로컬에서 처리하며 Windows 저장 창에서 위치를 선택합니다. 기존 ‘내보내기’에서 웹툰 PNG와 원고 TXT도 받을 수 있습니다.

## 작업실 이름

오른쪽 상단의 ‘이름 변경’(작은 창에서는 연필 아이콘) 또는 왼쪽 상단의 이름을 클릭하세요. 변경한 이름은 이 PC의 모든 작품에서 상단과 창 제목에 표시됩니다. ‘기본 이름으로’를 누른 뒤 저장하면 ‘툰지음’으로 돌아갑니다.

## 내 인물

- [내 인물 화면](dist/People.png)에서 이름과 설명을 입력하거나 사진을 올리고 ‘인물 생성’을 누르면 정면, 측면, 후면이 나란히 들어간 기준표 한 장을 요청합니다. 설명이나 그림체를 바꾸고 ‘수정 반영’을 누르면 이전 그림을 참고합니다. 새 사진을 올리면 그 사진을 우선합니다.
- web/people.js는 모든 작품에서 공유하는 인물의 작성 중인 설정, 완성본과 직전 그림을 별도로 관리합니다. 원고 아래 표시된 이름을 누르면 인물 설정을 볼 수 있습니다. 인물 설정을 바꿔도 기존 컷은 그대로 보존됩니다.
- 내 인물과 아트 디렉터의 참고 사진은 Windows 파일 선택 창에서 고릅니다. 별도 프로세스에서 30MB 및 6,400만 화소 제한을 확인한 뒤 긴 쪽이 최대 1,280픽셀인 PNG로 저장합니다. 선택 취소나 변환 실패 시 기존 사진은 유지됩니다.
- AI 콘티에는 인물 설명, 작화에는 인물 설명과 기준표를 전달합니다. 사진은 인물 생성·수정에만 전송합니다. 한 컷당 최대 네 명을 참고하며 장면에 이름이 나온 인물을 우선합니다. 같은 이름의 작품별 인물이 있으면 ‘내 인물’의 기준표에 작품별 의상과 색상 설정을 적용합니다.
- `node tests/people.cjs`로 이름 인식, 사진 제외, 기준표 선택을 검사합니다.

## 말풍선과 꼬리 편집

- [컷 편집](dist/Bubble.png)과 콘티 편집에서 ‘말풍선 추가’로 대사를 여러 개 작성하세요. 대사마다 45자까지 입력할 수 있습니다. 비어 있는 줄은 저장할 때 제외됩니다.
- 컷 미리보기에서 말풍선을 드래그하세요. 겹치면 번호가 붙은 대사 칸을 눌러 선택할 수 있습니다. 보라색 점으로 꼬리 시작점을, 주황색 점으로 꼬리 방향과 길이를 조절하세요. 방향 버튼으로 위, 아래, 왼쪽, 오른쪽을 지정하거나 자동 배치, 꼬리 없음을 선택할 수도 있습니다.
- 말풍선 편집은 이 PC에서 처리합니다. 기존 대사와 위치는 유지되며, 저장한 결과는 PNG 출력에도 적용됩니다. 조절점과 선택 표시는 편집창에만 보입니다.
- 대사 저장과 꼬리 위치 검사는 `node tests/bubble.cjs`로 실행합니다.

## 그림체와 콘티

- 작업실의 ‘전체 12종’에서 [그림체 미리보기](dist/Styles.png)를 비교하고 선택할 수 있습니다. 오프라인 연습용 미리보기는 AI 작화 결과와 다를 수 있습니다.
- [콘티 편집](dist/Storyboard.png)의 ‘공통 인물과 배경’ 입력창은 기존 높이의 두 배로 표시합니다.

## 아트 디렉터

- [작품 스타일](dist/Director.png)에서 참고 이미지를 분석한 뒤 색감, 선화, 채색, 조명과 분위기를 수정하고 프리셋으로 공유할 수 있습니다. 프리셋은 이 PC의 작품 사이에서만 공유합니다.
- 등장인물 탭에서 인물을 직접 등록하거나 원고에서 찾고 의상 색상과 얼굴·전신 기준표를 선택합니다. 컷 원본 1장과 인물 기준표 최대 4장을 함께 전달합니다.
- [컷 수정](dist/Retouch.png)에서 자연어로 한 컷 또는 여러 컷을 수정합니다. 한 컷을 수정할 때는 선택 사각형 안만 1024×1024 화면에 합성할 수 있습니다. 원본과 수정안을 비교한 뒤 채택하며 컷당 이전 그림을 최대 10개 보관합니다.
- director.go는 스타일과 인물 분석 및 작화 요청을 구성합니다. web/director.js에서 원본, 비교할 수정안, 그림 기록, 작품별 설정과 공용 프리셋을 관리합니다. 기존 library.json에 선택 필드를 추가하며 이미지 파일은 기존과 같은 작품 폴더에 보관합니다.

## 구조

- desktop_windows.go에서 Wails 창, 중복 실행 방지, WebView2 프로필 및 Windows 파일 저장 대화상자를 구성합니다. 외부 브라우저를 실행하거나 작업실용 포트를 열지 않습니다.
- desktop.go와 web/desktop.js에서 앱 내부 통신, 중단, 로그인 안내, 종료 시 저장을 처리합니다. main.go는 공통 기능을 처리하고 인물과 작품 이미지는 앱 내부에서 확인한 ID로만 읽습니다. 화면용 캐시는 %LOCALAPPDATA%\ToonJieum\WebView2에 저장합니다.
- Windows 앱 구성 요소의 라이선스는 [Desktop-LICENSES.txt](third_party/Desktop-LICENSES.txt)를 참고하세요.
- codex.go는 [공식 Codex app-server](https://developers.openai.com/codex/app-server)의 관리형 ChatGPT 로그인을 사용합니다. 로컬 개인 사용을 위한 구성입니다. 인증 과정은 Codex가 담당하며 앱은 표준 입출력으로 로그인 시작, 현재 계정 유형 확인, 로그아웃, 작업 시작과 결과 수신을 처리합니다. 기존 Codex의 로그인이나 설정을 공유하지 않습니다.
- 작업마다 ChatGPT 유형을 다시 확인하고 임시 읽기 전용 스레드를 엽니다. 셸, 웹 검색, 플러그인, 하위 에이전트를 끄고 서버에서 도구 실행을 요청하면 거절합니다. ai.go의 별도 콘티 및 코칭 지시문과 JSON 스키마를 사용합니다. 작화를 시작하기 전에 codex-code-mode-host 실행 파일을 검사합니다. 작화 작업은 내장 이미지 생성 도구를 요청하고 imageGeneration 이벤트의 PNG 또는 Codex 전용 생성 폴더에 저장된 PNG를 읽습니다.
- web/app.js는 원고 버전과 콘티, 코칭, 검토, 순차 작화, 중단 및 재개, 이미지 가져오기와 내보내기를 관리합니다. web/art.js는 연습용 그림을 그리고 web/bubble.js는 말풍선을 그립니다.
- 포함된 Pretendard는 [OFL](web/OFL.txt), OpenAI Codex는 [Apache 2.0](third_party/Codex-LICENSE.txt) 및 [고지](third_party/Codex-NOTICE.txt)를 참조하세요.

## 자동 업데이트

v0.2부터 시작할 때 [공식 GitHub 릴리즈](https://github.com/jieumprj/ToonJieum/releases/latest)를 확인합니다. v0.1은 [v0.2 설치 안내](releases/v0.2.md)에 따라 한 번 직접 업데이트하세요.

- 새 정식 버전이 있으면 현재 실행 중인 앱과 같은 아키텍처의 ZIP을 백그라운드에서 받습니다. 업데이트 확인에는 작품, 사진, ChatGPT 인증 정보를 사용하지 않습니다.
- 다운로드가 끝나면 GitHub의 SHA-256, 압축 파일 구성과 실행 파일 아키텍처를 확인합니다. 설치 직전에도 파일이 변경되지 않았는지 검사합니다.
- **저장 후 다시 시작**을 선택하거나 앱을 정상 종료하면 같은 폴더에 업데이트를 적용합니다. 다운로드 도중 종료하면 다음 실행 때 다시 시도합니다. 앱 폴더에 쓰기 권한과 여유 공간이 필요합니다.
- 교체 실패 시 이전 파일로 복구합니다. 수동 업데이트가 필요하면 앱을 닫고 최신 ZIP 전체를 쓰기 가능한 새 폴더에 풀어 사용하세요.

## 릴리즈 관리

- 현재 버전은 [VERSION](VERSION), 버전별 변경 내용은 [releases](releases)에 기록합니다. [v0.2 변경 내용](releases/v0.2.md)을 참고하세요. 첫 공개 버전은 [v0.1](releases/v0.1.md)입니다.
- 버그 수정은 `0.2.1`, 기능 추가는 `0.3`처럼 올립니다. 이미 공개한 태그와 배포 파일은 유지합니다.
- 다음 버전을 준비할 때는 `go install github.com/tc-hib/go-winres@v0.3.3`으로 설치한 실행 파일을 PATH에 두고 `./scripts/set-version.sh 0.2.1`을 실행합니다. VERSION과 Windows 제품 정보가 함께 갱신됩니다.
- `releases/v0.2.1.md`처럼 해당 버전의 변경 내용을 작성하고 `./build.sh`와 화면 테스트를 마친 뒤 변경 사항을 커밋해 main에 푸시합니다.
- 배포할 커밋에 `git tag -a v0.2.1 -m "툰지음 0.2.1"`로 태그를 만들고 `git push origin v0.2.1`을 실행합니다. [GitHub Actions](https://github.com/jieumprj/ToonJieum/actions/workflows/release.yml)가 태그와 버전을 대조하고 테스트와 빌드를 거쳐 두 ZIP과 SHA256SUMS.txt를 게시합니다. 마지막으로 릴리즈 페이지에서 첨부 파일을 확인합니다.

- [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)가 제공하는 ZIP의 SHA-256 검증값과 `update.go`의 파일 목록이 필요합니다. 기존 클라이언트와 호환되도록 압축 파일 이름과 내부 경로를 유지합니다. main 푸시와 태그 푸시 모두 Windows에서 교체와 복구를 테스트하며, 태그 푸시만 배포합니다.

## 빌드와 테스트

- Go 1.26 이상, POSIX 셸, curl, shasum, tar, zip이 있는 환경에서 `./build.sh`를 실행합니다. 이 스크립트는 테스트와 정적 검사를 실행하고 공식 npm 패키지 @openai/codex 0.180.0의 Windows용 아카이브를 SHA-256으로 검증한 뒤 Windows GUI 실행 파일과 필수 런타임을 압축합니다. 별도 Node.js 설치가 필요 없습니다.
- 오프라인 빌드는 먼저 `go mod download`로 Go 모듈을 준비하고 TOONJIEUM_CACHE 아래에 win32-x64.tgz 및 win32-arm64.tgz를 준비합니다. rsrc_windows_*.syso는 go-winres v0.3.3으로 만든 Windows 아이콘, 제품 정보 및 매니페스트입니다.
- `go test ./...`는 로컬 저장, 세션 보호, 생성 이벤트, 이미지 허용 경로와 키 환경 변수 제외를 테스트합니다. TEST_CODEX에 동일 버전의 로컬 Codex 실행 파일 절대 경로를 지정하면 빈 임시 프로필에서 로그인 시작과 취소, 텍스트와 이미지 작업용 스레드 생성을 확인합니다. 같은 버전의 codex-code-mode-host를 실행해 로컬 모의 서버에서 받은 PNG와 원본도 비교합니다. 실제 로그인이나 외부 모델 호출은 수행하지 않습니다.
- 개발 중에는 실행 파일과 같은 위치에 runtime/bin 아래에 같은 버전의 codex와 codex-code-mode-host(Windows는 각각 .exe)를 둡니다. TOONJIEUM_DIR로 작품 저장 폴더를 지정할 수 있습니다. 비 Windows 환경에서만 TOONJIEUM_HEADLESS=1로 자동화 테스트용 임시 웹 서버를 열 수 있습니다. 테스트 URL을 공유하지 마세요. Windows 배포본은 이 경로를 사용하지 않습니다.
