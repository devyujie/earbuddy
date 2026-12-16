<div align="center">
  <img src="../assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>이어폰 배터리를 한눈에.</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=release"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="platform: Windows" src="https://img.shields.io/badge/platform-Windows-0078D6?style=flat-square">
    <a href="https://nsh.dev/"><img alt="built with nsh" src="https://img.shields.io/badge/built_with-nsh-F0704A?style=flat-square"></a>
    <a href="https://github.com/devyujie/earbuddy/blob/main/LICENSE"><img alt="license: MIT" src="https://img.shields.io/github/license/devyujie/earbuddy?style=flat-square&amp;label=license"></a>
  </p>
  <!-- /badges -->
  <p>
    <a href="../README.md">简体中文</a> ·
    <a href="README.en.md">English</a> ·
    <a href="README.ja.md">日本語</a> ·
    <strong>한국어</strong>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><img src="../assets/download-ko.svg" height="56" alt="다운로드"></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/demo/demo-zh-dark.gif">
  <img alt="EarBuddy 사용 영상: 홈 화면에서 이어폰 음량이 오르내리고, 기기 페이지와 정보 페이지를 거쳐 홈으로 돌아옵니다" src="../assets/demo/demo-zh.gif">
</picture>

EarBuddy는 Windows 작업 표시줄에 상주하며 Bluetooth 이어폰의 배터리 잔량을 보여 주는 가벼운 네이티브 앱입니다. 시스템이 이미 기록한 잔량만 읽어 오기 때문에 이어폰에 별도 요청을 보내지 않으며, 추가 배터리 소모도 없고 절전 중인 이어폰을 깨우지도 않습니다.

> [!NOTE]
> 설치 파일은 코드 서명이 되어 있지 않습니다. 처음 실행할 때 Windows 보안 창에 “Windows에서 PC를 보호했습니다”가 뜨면 **추가 정보**를 누른 뒤 **실행**을 선택하세요.

## 작업 표시줄 아이콘

- **세 가지 아이콘 스타일**: 백분율, 막대, 신호 세 가지 스타일을 지원하며 작업 표시줄의 밝기 테마에 자동으로 맞춥니다. 잔량이 경고선 아래로 내려가면 빨간색으로 바뀌고, 원하면 Windows 알림도 함께 띄울 수 있습니다.
- **자동 추적 또는 기기 고정**: 기본으로는 현재 연결되어 잔량을 알리는 이어폰을 보여 주며, 설정에서 특정 이어폰을 고정해 두고 연결이 끊겼을 때 아이콘이 흐려지게 할 수도 있습니다.
- **연결 상태 즉시 반영**: 연결은 되었지만 잔량 정보가 없을 때는 초록색 이어폰 아이콘, 연결이 끊겼을 때는 흐린 아이콘으로 표시합니다. 이어폰이 연결되거나 해제되면 다음 주기를 기다리지 않고 바로 바뀝니다.

## 홈

- **배터리 링**: 현재 이어폰 잔량을 원형 링으로 직관적으로 보여 줍니다(배터리가 여러 개일 때는 평균값 표시). 이어폰이 연결된 상태에서는 링 안의 이어폰 아이콘을 끌어당겨 튕겨 볼 수도 있습니다.
- **실시간 음량 참고**: 이어폰이 연결되어 있고 창이 열려 있을 때 오른쪽에 재생 중인 소리의 스펙트럼과 추정 데시벨이 표시됩니다. 80 dB를 넘으면 노란색으로 음량이 크다는 점을 알려 줍니다. 시스템 출력 소리만 읽고 마이크에는 접근하지 않으며, 창을 트레이로 숨기면 즉시 중지됩니다.
- **일별 사용 히트맵**: 이어폰이 연결된 시간을 날짜별로 기록해 1년 단위 히트맵으로 보여 주며, 날짜에 마우스를 올리면 해당 날짜의 사용 시간을 확인할 수 있습니다. 모든 기록은 이 PC에만 저장되어 재설치해도 유지됩니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/home-ko-dark.png">
  <img alt="EarBuddy 홈 화면: 왼쪽에 배터리 링, 오른쪽에 이어폰 음량, 그 아래 1년치 사용 기록 히트맵" src="../assets/promo/home-ko.png">
</picture>

## 기기

이 컴퓨터에 페어링된 모든 Bluetooth 이어폰을 한눈에 모아 보여 줍니다. 각 기기의 연결 상태, 현재 잔량, 마지막 연결 시각을 줄별로 확인할 수 있어 여러 이어폰을 관리하거나 잔량이 표시되지 않는 기기를 점검할 때 편리합니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/devices-ko-dark.png">
  <img alt="EarBuddy 기기 페이지: 이 컴퓨터에 페어링된 이어폰과 각각의 연결 상태, 마지막으로 연결된 시간" src="../assets/promo/devices-ko.png">
</picture>

## 설정

- **빠른 설정 검색**: 상단 검색창을 클릭하거나 `Ctrl+K`를 눌러 키워드를 입력하면 원하는 항목으로 바로 이동합니다.
- **자주 쓰는 옵션 간편 설정**: 트레이 아이콘 스타일, 잔량 갱신 주기, 저전량 경고선과 시스템 알림, 히트맵 색상과 라벨, 표시 언어, 밝게/어둡게 테마, 닫기 버튼 동작, 로그인 시 시작 등을 바꿀 수 있습니다. 모든 변경 사항은 즉시 적용되어 로컬에 저장됩니다.
- **원클릭 진단 정보 복사**: 잔량 표시가 이상할 때 설정 페이지 맨 아래에서 진단 정보를 복사해 공유할 수 있습니다. 복사 전 포함 항목을 안내하며 실제 Bluetooth 주소는 자동으로 가려집니다. 컴퓨터 이름, 사용자 이름, 개인 파일은 포함되지 않습니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/settings-ko-dark.png">
  <img alt="EarBuddy 설정 페이지: 상단의 검색창, 그 아래 그룹마다 둥근 모서리의 카드: 잔량 단계별 트레이 아이콘 모습, 스타일과 읽기 주기의 세그먼트 스위치" src="../assets/promo/settings-ko.png">
</picture>

## 다운로드 및 업데이트

[GitHub Releases](https://github.com/devyujie/earbuddy/releases)에서 내려받을 수 있습니다:

| 플랫폼 | 패키지 | 요구 사항 |
| --- | --- | --- |
| **Windows** (64비트) | 설치 버전 `EarBuddy-Setup-<version>.exe` 또는 무설치 압축 파일 `EarBuddy-<version>-win-portable.zip` | Windows 10 (1809 이상) 또는 Windows 11. 반투명 유리 효과 창은 Windows 11 22H2 이상에서 지원되며 이전 버전에서는 깔끔한 단색 화면으로 표시됩니다 |

- 현재 사용자 단위로 설치되어 관리자 권한이 필요 없으며, 새 버전을 덮어 설치하면 바로 업그레이드됩니다.
- 백그라운드에서 조용히 업데이트를 확인하고 자동으로 내려받으며, **정보** 페이지에서 **지금 확인**을 눌러 수동으로 확인할 수도 있습니다. 화면만 바뀌는 작은 업데이트는 재설치 없이 온라인으로 바로 적용됩니다.
- 업데이트 확인 및 다운로드 시 Windows 시스템 프록시 설정을 자동으로 따르며, 프록시에 연결할 수 없으면 직접 연결로 전환합니다.

## 지원 이어폰

Windows에 배터리 잔량을 보고하는 Bluetooth 이어폰이라면 클래식 Bluetooth와 저전력 Bluetooth 모두 사용할 수 있습니다. 일부 이어폰은 통합 잔량 하나만 보고하거나 소리를 몇 초간 재생한 뒤부터 보고를 시작하며, 충전 케이스 잔량은 현재 읽지 않습니다.

간체 중국어, 영어, 일본어, 한국어 네 가지 언어를 지원하며 시스템 언어를 따르거나 직접 선택할 수 있습니다.

## 피드백 및 개발 문서

- 사용 중 문제나 제안할 내용이 있다면 [피드백 페이지](https://github.com/devyujie/earbuddy/issues)에 남겨 주세요.
- [기여 가이드](CONTRIBUTING.en.md): 개발 환경 구성, 코드 규칙 및 변경 사항 제출 방법.
- [개발 노트](dev/README.md): Windows 배터리 감지 원리, 개발 시 주의점 및 온라인 업데이트 구현 정리(중국어).
- [변경 기록](../CHANGELOG.md): 버전별 변경 내역(중국어·영어).

EarBuddy는 [MIT 라이선스](../LICENSE)로 배포되며 제작자는 [0x5E](https://github.com/devyujie)입니다. 서드파티 오픈소스 및 아이콘 출처는 [THIRD_PARTY_NOTICES.en.md](THIRD_PARTY_NOTICES.en.md)에서 확인할 수 있습니다.

## 감사의 말

EarBuddy는 아래의 오픈소스 프로젝트와 리소스를 바탕으로 만들어졌습니다.

- [nsh](https://nsh.dev): 크로스 플랫폼 네이티브 데스크톱 프레임워크 및 업데이트 지원.
- [Rust](https://www.rust-lang.org): 시스템 하위 계층 Bluetooth 기기 및 잔량 읽기.
- [Inno Setup](https://jrsoftware.org/isinfo.php): Windows 설치 파일 패키징 도구.
- [GitHub Actions](https://github.com/features/actions): 자동 테스트 및 릴리스 배포.
- [Tabler Icons](https://tabler.io/icons) · [Lucide](https://lucide.dev): 인터페이스 아이콘.

이어폰 그래픽 소재는 [Noun Project](https://thenounproject.com)의 Jerry Cannary 작품입니다.

## 스타 추이

[![스타 추이](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
