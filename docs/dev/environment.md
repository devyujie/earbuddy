# 开发环境和 CI 里的几件事

每条先写现象，再写处理办法。装环境的步骤见 [CONTRIBUTING](../../CONTRIBUTING.md#搭环境)。

## 工具不在 PATH 上

现象：`nsh` 和 `cargo` 装好了，有的终端里还是提示找不到程序。`nsh check`、`nsh run` 要调用 `cargo`，`cargo` 找不到时报的是 nsh 的错。

原因：两者都是按用户安装的，nsh 在 `%LOCALAPPDATA%\nsh\bin`，cargo 在 `%USERPROFILE%\.cargo\bin`。安装程序只给之后新开的终端改 PATH。安装之前就开着的 shell 里没有，编码 Agent 的 shell 常是这样。

处理：开一个新终端。开不了的，给当前这个 shell 补上，Git Bash 里（`$LOCALAPPDATA` 是 Windows 写法的路径，先转成 `/c/…`）：

```sh
export PATH="$(cygpath -u "$LOCALAPPDATA")/nsh/bin:$HOME/.cargo/bin:$PATH"
```

PowerShell 里：

```powershell
$env:Path += ";$env:USERPROFILE\.cargo\bin;$env:LOCALAPPDATA\nsh\bin"
```

先装好 Visual Studio 生成工具再装 Rust。rustup 装 MSVC 工具链时不检查前置组件，缺了会照装不误，到编译时才报错。

## 进程一多命令就慢

现象：一口气起了几十个并行 shell，每条命令要等 30 到 120 秒。

处理：少起进程。一个进程能做完的事不拆开：下载用 `curl --parallel`，循环写进一个 PowerShell 脚本。每次调用 `powershell` 都是起一个新进程。

## crates.io 很慢，或者抽风

现象：`cargo` 访问 crates.io 只有几十 KB/s。一次普通的 `cargo metadata` 刷新索引卡了三分钟以上，期间它占着 package-cache 锁，别的 cargo 命令都跟着等。CI 上索引偶尔返回 503。

处理：

- 依赖缓存到本地以后，给 cargo 和每条 nsh 命令带上 `CARGO_NET_OFFLINE=true`，或者 `cargo --offline`。
- CI 里每条 nsh 命令都走 `scripts/with-retry.ps1`。它只在这一种失败上重试，别的原因一次就报出来。

## 终端安全软件短暂占用新文件

现象：企业终端安全软件会看一眼新写出来的程序和刚启动的程序。它占用文件的时间很短，几十毫秒到几秒，撞上的操作就失败。见过的几种：

- `nsh package` 在往 exe 里嵌图标那一步报 `EndUpdateResourceW … (os error 110)`。Inno Setup 编译也会。
- 应用启动后的头十秒里，改名报 `os error 32`（另一个程序正在使用此文件）。
- 测试里刚写完一个文件就断言“现在能改名”，偶发失败。
- PowerShell 的 `Add-Type` 编译一段 C#，报对 `%TEMP%` 下某个 `.dll` 拒绝访问，重试十几次都一样。开发机上遇到的情形和绕开的写法见 [verify-on-device.md](verify-on-device.md#点击)。

处理：

- 输出放到仓库的 `.nsh\` 下面，不放 `%TEMP%`。开发机上这样打包一次就过。
- 重试。打包撞上时，隔 20 秒左右再打一次，多试几次。测试里断言之前先轮询等待，写法见 [`ext/earbuddy-native/src/update.rs`](../../ext/earbuddy-native/src/update.rs) 测试里的 `lets_go`。
- 换文件放在退出那一刻，等占用过去再做，见 [updater.md](updater.md)。
- 想量一下新文件被占多久：往那个目录写一个 exe 的副本，末尾改一个字节，让它对安全软件是新文件；一写完就试着改名，失败隔 20 毫秒再试，记下多久才成。
- 想知道是谁开着某个文件：Restart Manager 能列出打开了它的进程（`rstrtmgr.dll` 的 `RmStartSession`、`RmRegisterResources`、`RmGetList`）。它只对文件回答，问目录返回 5。

量占用时间、查占用进程、打包时自动重试，这三样当初各有一个辅助脚本，不随仓库分发。

## 访问 GitHub 不稳

现象：`git clone`、`git push` 到 github.com 时断时续，报 `Connection was reset` 或者 443 端口超时。`api.github.com`、`codeload.github.com` 直连有时通有时不通。

处理：

- 只要文件、不要历史的时候，不走 git：
  - `https://codeload.github.com/<owner>/<repo>/tar.gz/HEAD` 下整个仓库的压缩包。
  - `https://raw.githubusercontent.com/<owner>/<repo>/HEAD/<路径>` 取单个文件，中文路径要百分号编码。
  - `https://api.github.com/repos/<owner>/<repo>/git/trees/HEAD?recursive=1` 列文件树。
- git 要走本机代理时，只给这一个仓库配，全局配置不动：

  ```sh
  PROXY="<本机代理，形如 http://127.0.0.1:端口>"
  git config --local http.https://github.com.proxy "$PROXY"
  ```

- 代理地址不写进脚本和文档，用变量带进去。
- 推送时关掉交互提示，免得一条命令挂在凭据弹窗上：

  ```sh
  GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never git push origin main
  ```

- 机器上没有 `gh` 命令时，用 git 存着的凭据直接调 GitHub API。`git credential fill` 从凭据管理器里把凭据取出来，交给 `curl -K -`（配置从标准输入读），凭据不出现在命令行上。两个变量装着它，不要打印：

  ```sh
  REPO=devyujie/earbuddy
  creds=$(printf 'protocol=https\nhost=github.com\npath=%s.git\n' "$REPO" | GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never git credential fill)
  cfg=$(printf 'user = "%s:%s"\n' "$(printf '%s\n' "$creds" | sed -n 's/^username=//p')" "$(printf '%s\n' "$creds" | sed -n 's/^password=//p')")
  printf '%s\n' "$cfg" | curl -sS -K - -H "Accept: application/vnd.github+json" "https://api.github.com/repos/$REPO/actions/runs?per_page=5"
  ```

  最后一行列出最近的几次运行，`id` 是运行号。要走代理，往 `cfg` 里再添一行 `proxy = "<本机代理>"`。盯发版还用得到两个地址：
  - `actions/runs/<运行号>/jobs`：每个任务和每一步的状态、结论，任务的 `id`。
  - `actions/jobs/<任务号>/logs`：整段日志。这个地址是跳转，带凭据问一次、只留下跳转去的地址，再不带凭据去取，凭据不跟着去别的主机：

    ```sh
    loc=$(printf '%s\n' "$cfg" | curl -sS -K - -o /dev/null -w "%{redirect_url}" "https://api.github.com/repos/$REPO/actions/jobs/<任务号>/logs")
    curl -sS -o job.log "$loc"
    ```

## CI 一轮很慢

现象：CI 一轮 35 到 57 分钟，编译缓存命中时约 31 分钟。Release 还要加上打包和安装包的时间。OTA 工作流只跑 `nsh check`，快得多。

原因：nsh 从源码编译自己的桌面运行时，这部分没有进缓存。

处理：按最坏情况安排时间。CI 只在有 pull request 或手动点的时候跑，所以推到 `main` 之前先在自己机器上过 `nsh check` 和 `nsh test`。Release 和 OTA 共用一个排队分组，一次只跑一个，第二次点下去要等第一个跑完，不会被它顶掉。

## GitHub Actions 的 `shell: pwsh` 步骤莫名失败

现象：一步里的脚本做完了自己要做的事，整步还是红的。

原因：GitHub 把 `shell: pwsh` 的步骤包成 `$ErrorActionPreference = 'stop'; . script; if (Test-Path variable:\LASTEXITCODE) { exit $LASTEXITCODE }`。步骤里最后一条原生命令返回非零，整步就失败。`git ls-remote --exit-code` 在标签不存在时返回 2。

处理：查一个可能不存在的远程标签，用不带 `--exit-code` 的 `git ls-remote`，再看输出（见 `.github/workflows/release.yml`）。一段没在 CI 上跑过的步骤，本机有 PowerShell 7 的话，照这个包装方式先跑一遍。

## `npx skills add` 的 `--dry-run` 不生效

现象：`npx skills@latest add <repo> --dry-run` 照样写入文件：skill 装进 `.agents/skills/`，给检测到的编码 Agent 建了链接（Windows 上 `.claude/skills/*` 是指向绝对路径的 junction），还生成 `skills-lock.json`。

处理：

- 先列清单：加 `-l`。挑着装：`-s <skill>`。
- 装完把内容审一遍，只留和项目有关的，许可记进 `THIRD_PARTY_NOTICES`。
- `.claude/` 已经在 `.gitignore` 里。
- 删 junction 用 PowerShell 的 `(Get-Item <路径>).Delete()`。不要递归删，递归会顺着 junction 把 `.agents/skills` 里的正本一起删掉。
