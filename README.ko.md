<div align="center">
  <img src="assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>이어폰 배터리를 한눈에.</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/stargazers"><img alt="스타" src="https://img.shields.io/github/stars/devyujie/earbuddy?style=flat-square&amp;label=%EC%8A%A4%ED%83%80"></a>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="최신 버전" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=%EC%B5%9C%EC%8B%A0%20%EB%B2%84%EC%A0%84"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="지원 OS: Windows 10 / 11" src="https://img.shields.io/badge/%EC%A7%80%EC%9B%90%20OS-Windows%2010%20%2F%2011-0078D6?style=flat-square">
  </p>
  <!-- /badges -->
  <p>
    <a href="README.md">简体中文</a> ·
    <a href="README.en.md">English</a> ·
    <a href="README.ja.md">日本語</a> ·
    <strong>한국어</strong>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><strong>다운로드</strong></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/home-ko-dark.png">
  <img alt="EarBuddy 홈 화면: 왼쪽에 배터리 링, 오른쪽에 이어폰 음량, 그 아래 1년치 사용 기록 히트맵" src="assets/promo/home-ko.png">
</picture>

EarBuddy는 Windows 작업 표시줄의 트레이에 상주하며 Bluetooth 이어폰의 배터리 잔량을 보여 주는 앱입니다. [nsh](https://nsh.dev)로 작성되었고 Electron은 쓰지 않습니다. 읽는 것은 Windows가 스스로 기록해 둔 잔량뿐이라, 이어폰에 명령을 보내지 않고 이어폰이 잠들어 있을 때도 깨우지 않습니다.

> 설치 파일은 코드 서명이 되어 있지 않습니다. 처음 실행하면 SmartScreen이 “Windows에서 PC를 보호했습니다”라는 화면을 띄웁니다. “추가 정보”를 누른 다음 “실행”을 누르세요.

## 한눈에 보이는 트레이 아이콘

- **아이콘이 잔량에 따라 바뀝니다.** 스타일은 퍼센트, 배터리 바, 신호 막대 세 가지이고, 색은 작업 표시줄의 밝기에 맞춥니다.  잔량이 경고선 아래로 떨어지면 빨간색으로 바뀌고, 동시에 Windows 알림을 보낼 수도 있습니다.
- **어떤 기기를 따를지도 정할 수 있습니다.** 기본값은 “Automatic”으로, 현재 연결되어 있고 잔량을 알려 주는 기기를 보여 줍니다. 대신 기기를 하나 고정할 수도 있고, 고정한 기기가 연결되지 않은 동안은 아이콘이 흐려집니다.
- **연결은 되었지만 잔량을 읽지 못하는 상태도 한눈에 알아볼 수 있습니다.** 이때 아이콘은 초록색 이어폰이고, 아무것도 연결되지 않았을 때는 흐린 색입니다. 이어폰이 연결되거나 끊어지면 다음 읽기를 기다리지 않고 아이콘이 바로 바뀝니다.

## 홈: 배터리 링, 이어폰 음량, 사용 기록

- **잔량을 링으로 그립니다.** 이어폰 한 쌍에 링 하나이고, 링 안에는 이어폰 두 개가 그려지며 두 이어폰 잔량의 평균을 보여 주고, 페이지 가운데에 놓입니다. 창을 열거나 홈으로 돌아올 때마다 링이 0에서 현재 잔량까지 차오릅니다. 잔량이 바뀌면 호가 부드럽게 움직입니다.
- **연결되면 오른쪽에 음량이 나타납니다.** 링이 왼쪽으로 가고 오른쪽에는 재생 중인 소리가 놓입니다. 소리는 주파수별로 24개 대역으로 나뉘고 세로 막대 하나가 한 대역입니다. 낮은 소리는 왼쪽, 높은 소리는 오른쪽에 있어 베이스 드럼과 심벌즈는 서로 다른 막대가 움직이며, 막대 꼭대기에는 작은 캡이 잠시 머물렀다가 천천히 내려옵니다. 막대의 높이는 링과 같습니다. 음량을 조정하거나 소리를 끌 때는 모두 함께 움직이며, 전체가 80 dB 회색 선을 넘으면 모두 노란색으로 바뀌며 “정상”이 “약간 큼”으로 바뀝니다. 창이 열려 있고 이어폰이 연결된 동안에만 읽습니다. 데시벨은 추정값입니다. 컴퓨터에는 귀가 없어서 Windows의 음량과 소리의 세기로 계산하므로, 이어폰마다 감도가 달라 실제와 차이가 납니다. 읽는 것은 Windows가 섞어서 이어폰으로 보내는 소리뿐이며 마이크는 사용하지 않습니다.
- **이어폰이 연결된 동안에는 링 안의 이어폰을 끌 수 있습니다.** 어느 쪽으로든 끌어 내보내고 손을 놓으면, 살짝 튕기면서 가운데로 돌아옵니다. 포인터는 올려놓으면 손 모양, 누르고 있는 동안은 사방 화살표, 놓으면 다시 손 모양이 됩니다. 끌어 낸 이어폰은 창 전체의 맨 앞에 표시되어 페이지 가장자리, 사이드바, 제목 표시줄에도 잘리지 않습니다.
- **얼마나 썼는지도 전부 기록합니다.** 이어폰이 컴퓨터에 연결된 시간은 날짜별로 합산됩니다. 연결된 동안에는 1분을 쓸 때마다 오늘의 시간과 칸이 갱신되고, 연결이 끊기면 그 자리에서 확정되며, 자정이 지나면 새로운 날로 넘어갑니다. 홈 아래쪽의 히트맵은 연 단위(한 주가 한 열인 칸)로 볼 수 있고, 툴팁은 포인터를 따라다니며 가리킨 날에 얼마나 썼는지를 보여 줍니다.
- **기록은 이 컴퓨터에만 저장됩니다.** 설정과 함께 앱의 데이터 폴더에 들어 있고, 앱을 지우고 다시 설치해도 그대로 남습니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/devices-ko-dark.png">
  <img alt="EarBuddy 기기 페이지: 이 컴퓨터에 페어링된 이어폰과 각각의 연결 상태, 마지막으로 연결된 시간" src="assets/promo/devices-ko.png">
</picture>

## 기기 페이지

- **이어폰마다 상태가 한 줄에 담겨 있습니다.** 연결되어 있는지, 잔량이 얼마인지(읽지 못했을 때는 “-”), 마지막으로 언제 연결되었는지(시스템 표준 시간대 기준, 날짜와 시간이 한 줄에)를 보여 줍니다. 포인터를 올린 행에는 옅은 배경이 생깁니다.
- **한 대도 없을 때는 한 줄만.** 기기 페이지 가운데에 “아직 연결된 기기가 없습니다”가 놓이고, 홈에는 설명 한 문장과 “다시 검색”만 남습니다.

## 설정 페이지

- **찾는 항목이 없으면 검색하세요.** 상단의 검색창을 클릭하거나 `Ctrl+K`를 누른 뒤 이름을 입력하고 Enter를 누르면, 그 행으로 이동해 강조해 줍니다.
- **그룹마다 카드 한 장.** 트레이 아이콘, 읽기, 저전량 경고, 언어 및 모양… 각 그룹은 둥근 모서리의 카드 한 장입니다. 제목은 카드 위에, 카드 안에는 한 줄이 한 항목이고, 줄과 줄 사이의 가는 선은 카드 가장자리까지 닿지 않습니다. 어느 항목이 어느 그룹인지 한눈에 보입니다.
- **히트맵은 취향대로 고칠 수 있습니다.** 테마 색은 5가지(기본인 초록, 파랑, 주황, 보라, 빨강)로, 모양을 보고 고릅니다. 주 라벨, 월 라벨, 색상 범례는 각각 끌 수 있습니다.
- **나머지 설정도 모두 여기 있습니다.** 트레이 스타일, 읽기 주기, 경고선, 시간 형식, 닫기 버튼의 동작, 로그인 시 자동 실행(처음부터 켜짐), 시작 시 업데이트 확인까지 각각 정할 수 있습니다. 바꾸면 바로 적용되고 이 컴퓨터에 저장되며, 기본값으로 복원하기 전에 한 번 확인합니다.
- **읽은 값이 이상할 때는 진단 정보를 복사합니다.** 먼저 무엇을 복사할지 보여 줍니다. 앱 버전, 설정, Windows 버전, Bluetooth 어댑터, 각 기기의 읽은 값이며, 기기 주소는 임시 값으로 바뀌고 컴퓨터 이름, 사용자 이름, 어떤 파일도 포함되지 않습니다. 확인한 뒤에 복사되고, issue에 붙여 넣으면 됩니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/settings-ko-dark.png">
  <img alt="EarBuddy 설정 페이지: 상단의 검색창, 그 아래 그룹마다 둥근 모서리의 카드: 잔량 단계별 트레이 아이콘 모습, 스타일과 읽기 주기의 세그먼트 스위치" src="assets/promo/settings-ko.png">
</picture>

## 정보

- **어떤 앱인지 한눈에.** 페이지 가운데에 앱 아이콘, 이름, “이어폰 배터리를 한눈에.”가 표시 언어로 놓이고, 그 아래에 버전이 있습니다.
- **직접 업데이트를 확인하려면 여기서.** “지금 확인”을 누르면: 최신 버전이면 창 오른쪽 아래에 작은 소리와 함께 토스트가 떴다가 저절로 사라집니다. 새 버전이 있으면 왼쪽 아래에 내려받기 진행 표시가 담긴 카드가 뜨고, 끝나면 버튼이 “다시 시작”으로 바뀝니다. 확인에 실패하면 카드에 이유가 나오고 버튼은 “다시 시도”가 됩니다. 확인하는 동안 버튼에 “확인 중…”이라고 뜨고 연달아 누르는 것은 받지 않습니다.
- **코드는 GitHub에 있습니다.** “GitHub 저장소”로 프로젝트를 열고, “오픈소스 라이선스”에 쓰인 오픈소스와 그 라이선스가 나열되고, 그 아래에 각각이 무엇에 쓰이는지가 한 문장씩 적힙니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/about-ko-dark.png">
  <img alt="EarBuddy 정보 페이지: 가운데에 앱 아이콘, 이름, 한 줄 소개, 버전, 그 아래 업데이트 확인 버튼과 저장소·라이선스 두 링크" src="assets/promo/about-ko.png">
</picture>

## 자동 업데이트

- **시작할 때 한 번, 그다음에는 3시간마다 확인합니다.** 새 버전이 있으면 백그라운드에서 내려받고, 진행 상황은 사이드바 아래쪽에 처음부터 진행률 표시줄로 표시됩니다. 내려받기가 끝나면 창이 닫혀 있을 때는 스스로 다시 시작해 새 버전으로 바뀌고, 열려 있을 때는 “Restart”을 눌러 주기를 기다립니다. 직접 확인하려면 “정보” 페이지에서 “지금 확인”을 누르세요.
- **앱이 스스로 하는 확인은 아무도 방해하지 않습니다.** 창이 열려 있든 닫혀 있든 아무 글자도 띄우지 않고 알림도 보내지 않습니다. 업데이트가 있을 때만 사이드바 아래에 카드가 뜹니다.
- **화면만 바뀐 버전은 OTA로 배포됩니다.** 새 코드는 수백 KB짜리 서명된 패키지 하나로 묶여 다음 시작 때 바로 실행되므로, 다시 설치할 필요가 없습니다. 새 패키지가 시작에 실패하면 앱은 자동으로 이전 버전으로 돌아갑니다.
- **프록시를 먼저 시도하고, 응답이 없으면 직접 연결합니다.** Windows에 프록시가 설정되어 있으면 먼저 프록시를 거쳐 GitHub에서 내려받고, 프록시가 응답하지 않으면 직접 연결로 바꿉니다. 

## 다운로드

[GitHub Releases](https://github.com/devyujie/earbuddy/releases)에서 내려받을 수 있습니다.

| 플랫폼 | 패키지 | 요구 사항 |
| --- | --- | --- |
| **Windows** (x64) | `EarBuddy-Setup-<version>.exe`, 또는 설치 없이 바로 쓸 수 있는 `EarBuddy-<version>-win-portable.zip` | Windows 10 (1809) 또는 Windows 11. 반투명 유리 효과가 적용된 창은 Windows 11 22H2 이상에서 쓸 수 있고, 그 이전 시스템에서는 같은 배치의 단색 버전으로 표시됩니다 |

> 사용자 단위로 설치되므로 관리자 권한이 필요 없고, 이전 버전 위에 설치하면 업그레이드됩니다. 1.1.0부터는 앱이 스스로 업데이트합니다.

## 지원 이어폰

잔량을 알려 주는 Bluetooth 이어폰이면 클래식 Bluetooth든 저전력 Bluetooth(LE)든 모두 됩니다. 잔량은 Windows가 기록하고 EarBuddy는 읽기만 합니다. 잔량을 하나만 알려 주는 이어폰도 있고, 연결해서 몇 초간 소리를 재생한 뒤에야 알려 주는 이어폰도 있습니다. 충전 케이스의 잔량은 읽지 않습니다.

표시 언어는 간체 중국어, 영어, 일본어, 한국어이며 시스템을 따르거나 직접 고를 수 있습니다.

## 문서와 개발 참여

- [CONTRIBUTING.en.md](CONTRIBUTING.en.md): issue 작성법, fork와 pull request, 개발 환경 구성, 코드 규약.
- [docs/dev/](docs/dev/README.md): 개발 노트(중국어). Windows가 잔량과 연결을 어떻게 기록하는지, nsh에서 주의할 점, 업데이트와 OTA 구현 방식.
- [CHANGELOG.md](CHANGELOG.md): 버전마다 바뀐 내용(중국어·영어).

위 문서는 중국어와 영어로 제공됩니다(개발 노트는 중국어만).

## 피드백

버그와 제안은 [Issues](https://github.com/devyujie/earbuddy/issues)로 알려 주세요.

EarBuddy는 [MIT 라이선스](LICENSE)로 배포되며 제작자는 [0x5E](https://github.com/devyujie)입니다. 사용한 서드파티 자료는 [THIRD_PARTY_NOTICES.en.md](THIRD_PARTY_NOTICES.en.md)에 정리되어 있습니다.

## 감사의 말

EarBuddy는 다음 프로젝트 위에 세워졌습니다.

- [nsh](https://nsh.dev): 인터페이스, 시스템 자원, 업데이트 방식. TypeScript 하나로 네이티브 코드까지 빌드되며 Electron은 쓰지 않습니다.
- [Rust](https://www.rust-lang.org): Windows가 기록한 기기와 잔량을 읽고 시스템과 통신합니다.
- [Inno Setup](https://jrsoftware.org/isinfo.php): 설치 파일.
- [GitHub Actions](https://github.com/features/actions): 변경마다 하는 확인, 릴리스, OTA.
- [Tabler Icons](https://tabler.io/icons)와 [Lucide](https://lucide.dev): 인터페이스 아이콘.

인터페이스의 이어폰 그림은 [Noun Project](https://thenounproject.com)의 Jerry Cannary 작품입니다.

## 스타 추이

[![스타 추이](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
