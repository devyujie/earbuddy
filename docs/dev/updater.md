# 应用内更新和 OTA

怎么发版、Release 里带什么，见 [CONTRIBUTING 的“发版”一节](../../CONTRIBUTING.md#发版)；整块功能的开关 `UPDATES` 也在那里。这篇写更新在应用里怎么跑、每个选择的原因、本地的源怎么验，以及 OTA 怎么工作和边界在哪。

## 流程

代码在 [`src/state/updater.ts`](../../src/state/updater.ts)，界面在 [`src/ui/Update.tsx`](../../src/ui/Update.tsx)。流程走一个可替换的 `runtime` 端口（`check`、`download`、`installOnQuit`、`restart`、`held`，代码包另有 `checkPackage`、`downloadPackage`、`restartInto`），单元测试换掉它。

1. 设置里“启动检查更新”开着时，启动 2 秒后查一次，之后每 6 小时一次。源是 `nsh.json` 的 `updater.github`，应用读 `releases/latest/download/latest.json`。草稿和预发布读不到。
2. 没拿到答复（连不上源）时，下一次的间隔是上一次的四倍，最长 6 小时。开机后网络可能还没起来。
3. 先找整个应用的新版本。有，而且能从这里装，就下载，进度最多每 100 毫秒告诉界面一次，最后一个字节一定告诉。
4. 下载完调 `installOnQuit()`：解包并校验，放在应用目录旁边的 `.nsh-updater-staged-<pid>-<应用目录名>\`。`canInstall` 为 false（目录没有写权限）时不下载，改为给出下载地址。
5. 窗口收着：等文件没人占用就 `Application.restart()`，退出那一刻 nsh 换上文件。窗口开着：显示“重新启动”，等人点。
6. 重启前记两样：窗口是开着还是收着（重来时照原样），以及重启进这个版本的次数。
7. 整个应用没有新版本时，找一份更新的代码包（OTA）。有就下载，下一次启动运行它，见下面 OTA 一节。

## 为什么这样做

### 不用 `installAndRestart()`

`installAndRestart()` 丢掉已解包的，再解包一次，马上换文件，再重启。企业终端安全软件会在应用启动后的头十秒里反复短暂占用运行中的 exe，每次几十毫秒。解包完立刻换文件正好撞上，在开发机上十次全部报 `os error 32`（另一个程序正在使用此文件）。

所以改成只解包一次，等到没有占用再重启。判断占用的是 `System.updateHeld()`（[`ext/earbuddy-native/src/update.rs`](../../ext/earbuddy-native/src/update.rs)）：把应用目录和解包目录里的每个文件、文件夹照 `fs::rename` 的方式用 DELETE 权限加全共享试开，开不了的返回名字。占用来了又走，一次“没人占用”不作数：连续三次（间隔 100 毫秒）都空才算。等待最长 10 秒（窗口收着）或 3 秒（人点的）。等不到就不重启，留着等人点“重新启动”。

nsh 在退出时换文件没有重试，没换上只记一行日志，并把下载好的包删掉。所以应用自己数重启：重启后还是旧版本就记一次，两次没换上就显示去 GitHub 手动下载。

### 代理

nsh 自己的 HTTP 客户端在进程启动时随引擎建好，全局一份。代理只在那一刻从环境变量读一次，不读 Windows 的系统代理。应用运行时再改环境变量不生效，开发机上试过：环境变量写对了，连接照样直连。

应用能接手的只有一处：Rust 里的 `nsh_core::runtime::set_updater_transport`，一个公开、有文档的接口。EarBuddy 的实现在 [`ext/earbuddy-native/src/net.rs`](../../ext/earbuddy-native/src/net.rs)：自己下载清单和更新包，每次请求现读注册表里 Internet Settings 的 `ProxyEnable`、`ProxyServer`（环境变量里有代理时优先用它）。签名、版本、大小、哈希仍然由 nsh 校验。跳转自己跟，每一跳都带上 `Range` 和 `Accept-Encoding: identity`，只跟到 https 或本机回环的地址。PAC 方式没覆盖，写 PAC 的网络收不到更新。

JS 侧每次检查之前调 `System.followProxy()`。第一次调到系统里有代理时才装上，之后一直走它，代理后来关了也不撤。到本机回环的请求不走代理。

`net.rs` 对 ureq 的依赖声明要和 nsh-core 一样（`~3.5.2`，带 `platform-verifier`、`socks-proxy`），否则会重复编译一份。

### 读 body 放在单独的线程里

Windows 上 ureq 的 `Agent::shutdown()` 叫不醒阻塞中的 `recv`。文档说立刻返回错误，开发机上实测读线程一直等到对端断开。所以 `net.rs` 把读 body 放在单独的线程里，外面用 `recv_timeout(60 秒)` 判断停滞：超过 60 秒没有数据就返回错误，那个线程留给它自己结束，最迟到客户端给整段 body 的总预算（30 分钟）。

## 打包时

- `nsh.json` 里有 `updater`，`nsh package` 就多写一个更新包 `<名字>-<版本>-<os>-<arch>.zip`，内容和免安装 zip 相同。旁边还有 `.nsh-updater.json`，在应用目录里是 `nsh\assets\nsh-updater.json`，写着包里的版本。
- `nsh package --id <标识> --app-version <版本>` 不改 `nsh.json` 就能换应用标识和版本号，适合做“假装是旧版本”的验证包。
- 换 `updater` 配置、换 `--id` 之后，`nsh package` 会重新编译 nsh 的运行时，开发机上 6 到 10 分钟。改应用的 Rust 代码有时也要，有时只要 10 秒，触发条件没弄清。只改 TSX 很快。缓存按配置区分，切回用过的配置快。打包命令不要加超时，冷编译被杀掉只能从头再来。
- 包打到 `%TEMP%` 下面时，开发机上 nsh 往新 exe 里嵌图标会撞上安全软件的占用（`os error 110`）。打到仓库的 `.nsh\` 下正常。
- 清单里的 `id` 和包的应用标识互不校验，nsh 允许一次更新改应用名和应用标识，绑定两者的是签名。所以用测试标识打的包能读真实的清单、装上真实的应用。装上之后它就是正式标识，会读写真实的 `%APPDATA%\com.earbuddy.app\`。这类验证必须带着独立的数据目录跑（[verify-on-device.md](verify-on-device.md#独立的数据目录)），前后核对用户的 `storage.json` 没被碰。

## 本地端到端

用本机回环上的一个源走整条链路：查、下载、验签、换文件、重启。它不碰 GitHub。

先知道三条：

- `allowHttp: true` 只对 `source: "runtime"` 的源有用（代码里调 `checkForUpdate({ url })`）。把它写进打包用的 `updater.url`，`nsh package` 会报错。打包版的 `updater.url` 写 `http://127.0.0.1:<端口>/latest.json` 加 `publicKey` 可以直接用。
- `publicKey` 一写进 `nsh.json`，应用就拒收没签名的清单。回环源也这样配，清单就要签。
- 下载中断后接着下时，请求带着 `Range` 发出，服务要答 `206` 和 `Content-Range`；不答就从头下。

下面都在仓库根目录做，产物放在 `.nsh/e2e/` 下（git 忽略）。`<端口>` 取一个没人用的本机端口。`nsh.json` 只在打包那一步临时改，所以先留副本。

1. 生成清单密钥，写出一对 `update.secret` 和 `update.pub`：

   ```sh
   nsh keygen .nsh/e2e/keys/update
   cp nsh.json .nsh/e2e/nsh.json.before
   ```

2. 把 `nsh.json` 里的 `updater` 那一块换成下面这样，其余一字不动：

   ```json
   "updater": { "url": "http://127.0.0.1:<端口>/latest.json", "publicKey": "<update.pub 的内容>" }
   ```

3. 用同一份代码打两个包，都用测试标识，数据目录不和装好的应用混在一起。旧包说自己是 `nsh.json` 里的版本，新包的版本号末位加一：

   ```sh
   nsh package --target windows --id com.earbuddy.app.e2e -o .nsh/e2e/old
   nsh package --target windows --id com.earbuddy.app.e2e --app-version <末位加一的版本> -o .nsh/e2e/new
   ```

4. 还原 `nsh.json`。两个包各要重编一遍运行时，中途被杀掉的构建不会替你还原：

   ```sh
   cp .nsh/e2e/nsh.json.before nsh.json
   git diff nsh.json
   ```

5. 写清单，随手各写一行说明。`nsh update-manifest` 从 `--entry` 目录里的 `nsh.json` 取 `id` 和 `version`，所以那个目录放一份改过的 `nsh.json`（`id` 是测试标识，`version` 是新版本号，`updater` 是第 2 步那一块），旁边放一个空的 `App.tsx`：

   ```sh
   mkdir -p .nsh/e2e/entry .nsh/e2e/feed
   printf '### Changed\n\n- A build for the local test.\n' > .nsh/e2e/notes.en.md
   printf '### 变更\n\n- 本地测试用的构建。\n' > .nsh/e2e/notes.zh.md
   nsh update-manifest .nsh/e2e/new/EarBuddy-<新版本>-windows-x86_64.zip --notes .nsh/e2e/notes.en.md --notes zh=.nsh/e2e/notes.zh.md --key .nsh/e2e/keys/update.secret --base-url http://127.0.0.1:<端口> --entry .nsh/e2e/entry -o .nsh/e2e/feed
   cp .nsh/e2e/new/EarBuddy-<新版本>-windows-x86_64.zip .nsh/e2e/feed/
   ```

6. 起一个只监听 `127.0.0.1` 的静态服务，把 `feed/` 服务出去，另开一个终端一直开着。下面的存成 `.nsh/e2e/serve.mjs`，跑 `node .nsh/e2e/serve.mjs .nsh/e2e/feed <端口>`：

   ```js
   import { readFileSync, statSync } from "node:fs";
   import { createServer } from "node:http";
   import { join, normalize } from "node:path";

   const [root, port] = process.argv.slice(2);
   const type = (file) => (file.endsWith(".json") ? "application/json" : file.endsWith(".md") ? "text/markdown; charset=utf-8" : "application/zip");
   createServer((request, response) => {
     // normalize() drops what would climb above the root; the leading slash is taken off.
     const file = join(root, normalize(decodeURIComponent(new URL(request.url, "http://localhost").pathname)).replace(/^[/\\]+/, ""));
     try {
       const { size } = statSync(file);
       const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
       if (range) {
         const start = Number(range[1]);
         const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
         response.writeHead(206, { "Content-Type": type(file), "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
         response.end(readFileSync(file).subarray(start, end + 1));
       } else {
         response.writeHead(200, { "Content-Type": type(file), "Content-Length": size, "Accept-Ranges": "bytes" });
         response.end(readFileSync(file));
       }
     } catch {
       response.writeHead(404).end("not found");
     }
   }).listen(Number(port), "127.0.0.1");
   ```

7. 带着独立的数据目录启动旧包（写法见 [verify-on-device.md](verify-on-device.md#独立的数据目录)）。设置里 `showOnStart: false`、`lowNotify: false`：窗口收着，下载完它才会自己重启。

8. 等一分钟上下，看三样：`feed/` 收到的请求；`<数据目录>\com.earbuddy.app.e2e\logs\app.log`；副本目录里 `nsh\assets\nsh-updater.json` 的版本。换没换上只认最后一样，nsh 在退出时写的那行 `installed version … as the app quit` 没有落进日志文件。

验证真实的 GitHub 源：`nsh package --target windows --id com.earbuddy.app.e2e --app-version <低于最新 Release 的版本> -o .nsh/e2e/real`，带着独立的数据目录启动，它会去读真实的 Release。上一节说了它为什么必须带独立的数据目录。

日志里每遍启动都有 nsh 的一行 `Tokens is not supported on this platform and is ignored`，是 nsh 自己的警告，看的时候跳过。密钥、`nsh.json` 的副本、`feed/` 都在 `.nsh/e2e/` 下，整个目录删掉即可。

## 看运行情况

- 应用自己的日志在 `%APPDATA%\<应用标识>\logs\app.log`。`nsh run` 下是真实的那个目录，测试副本是它自己的数据目录。JS 里的 `console.warn` 都落在那里，查更新失败的原因是一行 `update: not checked Error: …`。经 `Application.restart()` 起来的那一遍是接着写的，不清空。代码包的事不在里面：包在哪一步、为什么没运行，是启动器写到平台日志的。
- 某个连接走了代理还是直连，看连接的去向，不看有没有拿到响应。开着系统代理的机器上直连也可能通，拿到一个 HTTP 404 说明不了什么。`Get-NetTCPConnection` 一次要一秒，抓不到不到一秒的连接；`GetExtendedTcpTable`（`iphlpapi.dll`）直接读系统的连接表，连同每条连接属于哪个进程，隔十几毫秒问一次就抓得到。时机是启动 2 秒后的那一次检查。
- 哪些文件此刻改不了名，是 `System.updateHeld()`。想知道是谁开着它们，办法见 [environment.md](environment.md#终端安全软件短暂占用新文件)（Restart Manager）。Restart Manager 只对文件回答，问目录返回 5。PowerShell 的双引号 here-string（`@"…"@`）里反引号是转义符，放 C# 代码要用 `@'…'@`。
- 盯一个跑着的工作流：装了 `gh` 的机器用 `gh run watch <运行号>`，没有 `gh` 的按 [environment.md](environment.md#访问-github-不稳) 里的办法直接调 API。

## 无头测试里

- `checkForUpdate()` 在 `nsh run` 和无头测试里恒为 null，更新流程在开发进程里看不到。
- `open(entry, { modules: { "nsh/updater": {...} } })` 做替身可行。函数替身必须返回值，传进替身的回调不可调用。替身的限制见 [nsh-gotchas.md](nsh-gotchas.md#无头测试)。

## OTA

OTA 是只含界面代码的更新：`nsh publish` 把 TSX 和它导入的东西打成签名包，装着的应用下次启动直接运行它，应用本身不重装。什么时候走它、怎么点，见 CONTRIBUTING 的“发版”。这里说它怎么工作，边界在哪。

### 配置和密钥

- `nsh.json` 里三样东西管着它：
  - `"build"`：构建号，完整版本和代码包共用一个计数。
  - `updater.publicKey`：清单密钥的公钥。写了它，应用就拒收没有签名的清单，所以 Release 里的 `latest.json` 旁边总有 `latest.json.sig`。
  - `updater.packages.roots`：根公钥的列表，根认证过的发布密钥签的代码包才算数。
- `nsh package` 把 `updater` 和 `build` 写进应用。应用信哪些根、拿哪个构建号去比，在打包那一刻就定了。只有带着这整套配置打出来的应用才收 OTA，第一个 OTA 之前要先发一个这样的完整版本。
- 三对密钥和一张证书，都放在 `keys/` 下，`.gitignore` 不收它：

  ```sh
  nsh keygen keys/root       # the app trusts it: keep root.secret offline
  nsh keygen keys/release    # signs the packages
  nsh keygen keys/update     # signs the manifest
  nsh certify --root keys/root.secret --key keys/release.pub --apps com.earbuddy.app -o keys/release.cert
  ```

  `root.pub` 写进 `updater.packages.roots`，`update.pub` 写进 `updater.publicKey`。应用只信根，所以换一把发布密钥、重签一张证书都不用发新应用。证书有有效期，官方文档说默认 365 天，过期前重签。`root.secret` 离线保管：拿着它的人能让所有装着的应用运行他的代码。
- Actions 从三个仓库 secret 里拿它们：`NSH_UPDATE_KEY`、`NSH_RELEASE_KEY`、`NSH_RELEASE_CERT`。

### 发布

```sh
nsh publish --key keys/release.secret --cert keys/release.cert -o dist/com.earbuddy.app-<构建号>.nshpkg
nsh verify dist/com.earbuddy.app-<构建号>.nshpkg --root keys/root.pub
powershell -File scripts\update-manifest.ps1 -Out dist -Key keys\update.secret -Package dist\com.earbuddy.app-<构建号>.nshpkg
```

`nsh publish` 从 `nsh.json` 取应用标识、版本和构建号。`nsh verify` 照一个信这个根的应用的办法再验一遍包。`scripts\update-manifest.ps1` 写 `latest.json` 和它的签名，清单里多一项 `package`；只发代码包、不带整个应用的归档时加 `-PackageOnly -Tag ota-v<版本>-<构建号>`。

### 应用里怎么走

- 一次检查先找整个应用的新版本，有就装它。没有才问 `checkForPackage()`，有就 `downloadPackage()`，重启是 `restartToPackage()`。代码包下载完只标成“就绪”，不解包，应用目录一个文件都不动。
- 应用只运行构建号比自己高的包。发了一个新构建号的完整版本以后，之前下载的包就是旧代码，会被删掉，下一个代码包的构建号要比它还高。所以每次发版，完整的也好、OTA 也好，都把 `build` 抬高。两个工作流都会拿 `nsh.json` 的 `build` 和上一个 Release 比，不够高就停在那里。
- `nsh run` 和无头测试里 `checkForPackage()` 同样是 null。

### 第一次启动是试用

- 包放在 `%APPDATA%\<应用标识>\updates\`。下载并校验完、还没运行的叫 `next.nshpkg`；启动时试运行的叫 `trying.nshpkg`；过了试用的叫 `current.nshpkg`。已经收下的包每次启动都再校验一遍。
- 试用从第一帧算起跑满 10 秒算通过（用户在之前正常退出也算通过）。通过了就改名成 `current.nshpkg`，它的构建号记为已接受。
- 没通过就删掉，下次启动跑原来的代码：代码加载不了（比如一个模块顶层抛了异常），或者虚拟机被停掉。试用期间崩溃或被强杀，会留下 `trying.nshpkg`，下次启动发现它就删。事件处理函数里后来抛的错误照常报告，不算试用失败。
- 应用每次都启动得起来。包出了问题就记日志，退到下一档能跑的代码。
- 通过的构建号会抬高一个下限：从那以后应用拒收更早的构建号，哪怕是可信的密钥签的。带着已知毛病的旧包就回不来了，这是防回滚。要撤一个坏包，发一个带修复的更高构建号。
- 这一遍跑的是哪份代码，`runningPackage()` 说：返回代码包的版本和构建号，跑的是应用自带的代码时返回 null。装着的应用自己是哪个版本、哪个构建号，`shellInfo()` 说。
- 包没按预期运行时，原因由启动器写到平台日志，不在 `app.log` 里，那几行以 `updates:` 开头。
- 手动试一个包：`nsh publish … -o next.nshpkg`，`nsh verify next.nshpkg --root keys/root.pub`，然后把 `next.nshpkg` 拷进上述 `updates\` 目录，启动应用。

### 两个工作流

- `Release` 发完整版本：测试，安装包，代码包，签名清单。它先核对 `build` 比上一个 Release 的高。
- `OTA` 从 Actions 页的按钮启动，只能从 `main`：跑 `nsh check`，发一个代码包和一份清单，打标签 `ota-v<版本>-<构建号>`。它把当前版本的安装包文件一起带到新的 Release 里，所以最新的 Release 仍然是人们下载安装包的地方。
- 标签用 `ota-` 开头，是因为 `v…` 开头的标签会触发一次 Release。
- `OTA` 不跑测试，点之前本地先过 `nsh test`。它和 `Release` 共用一个排队分组，一次只跑一个。

### 带不动的东西

代码包运行在装着的那个应用里，沿用它的标识、数据和声明的 capabilities，能力上限就是装着的应用声明的那些。所以下面这些要走 `Release`：

- Rust 模块。
- `nsh.json` 的 `updater`（清单的源、信任的根）。
- 比装着的应用声明的更多的 capabilities。
- 需要比装着的应用所带的 nsh 更新的代码。每个包记着能运行它的最低 nsh 版本，默认是发布它的那个 nsh。
- 调用原生函数、而装着的应用还没有这个函数的 TSX。这样的调用先用特性检测挡一下，或者随 `Release` 发。
