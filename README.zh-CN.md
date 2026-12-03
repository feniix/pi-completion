# pi-completion

[English](https://github.com/ttimasdf/pi-completion/blob/main/README.md)

为 [pi coding agent](https://github.com/earendil-works/pi) 提供 Shell 补全。它可为 pi 的命令、选项和参数提供 Tab 补全，支持：

- **Bash**
- **Zsh**
- **PowerShell 7（pwsh）**

`pi-completion` 是独立的命令行工具；不需要安装可选的 pi 扩展也能使用 Shell 补全。

支持 Pi **1.0.0 至 1.8.0**。工具会根据 `PATH` 上的 `pi` 可执行文件选择补全定义。

## 快速开始

先全局安装该工具，再为正在使用的 Shell 执行安装命令：

```bash
bun add --global pi-completion

# 选择一种 Shell：
pi-completion install bash
pi-completion install zsh
pi-completion install pwsh
```

安装程序会更新以下位置：

| Shell | 修改内容 |
| --- | --- |
| Bash | `~/.bashrc` |
| Zsh | 可写 `fpath` 目录中的 `_pi` 补全文件，以及 `~/.zshrc` |
| PowerShell | PowerShell 配置文件（`$PROFILE`） |

重启 Shell，或执行安装程序输出的重新加载命令。

## 检查安装

查看包内最新的补全定义版本：

```bash
pi-completion --version
```

确认当前 Shell 能找到该命令：

```bash
command -v pi-completion   # Bash 和 Zsh
Get-Command pi-completion  # PowerShell
```

## 手动安装

如果希望自行管理 Shell 配置，或不希望安装程序修改配置文件，请使用此方式。将下方与 Shell 对应的配置加入启动文件。这些示例使用 `bunx`，无需全局安装 `pi-completion`。

### Bash

将以下内容加入 `~/.bashrc`：

```bash
source <(bunx pi-completion bash)
```

使用 `source ~/.bashrc` 重新加载配置。

### Zsh

先生成一次补全文件，再将配置加入 `~/.zshrc`：

```zsh
mkdir -p ~/.zfunc
bunx pi-completion zsh > ~/.zfunc/_pi
```

```zsh
# ~/.zshrc
fpath=(~/.zfunc $fpath)
autoload -Uz compinit && compinit
```

重新打开 Shell，或执行 `source ~/.zshrc`。

### PowerShell

将以下内容加入 PowerShell 配置文件（`$PROFILE`）：

```powershell
bunx pi-completion pwsh | Out-String | Invoke-Expression
```

如果配置文件不存在，可通过下面的命令创建并打开：

```powershell
New-Item -ItemType File -Path $PROFILE -Force
notepad $PROFILE
```

保存后重新打开 PowerShell 会话。

若不希望每次启动 Shell 时通过 `bunx` 下载或解析包，请使用 `bun add --global pi-completion` 全局安装，并将上述配置片段中的 `bunx pi-completion` 替换为 `pi-completion`。

## Home Manager 与只读 Shell 配置

如果 `~/.bashrc` 或 `~/.zshrc` 由 Home Manager 或其他工具管理，文件可能是只读的。此时，`pi-completion install` 会尽可能写入补全文件，并输出需要加入 Home Manager 配置的片段。

例如，Bash 配置等价于：

```nix
programs.bash.initExtra = ''
  source <(pi-completion bash)
'';
```

对于 Zsh，请确保 `_pi` 所在目录在运行 `compinit` 前已加入 `fpath`。安装程序会输出本机对应的目录和精确配置片段。

## 可选的 pi 扩展

本包还带有可选的 pi 扩展。它会在尚未安装 Shell 补全时提示你，并提供 `/completion-install` 命令。

先安装 CLI，再将扩展注册到 pi：

```bash
bun add --global pi-completion
pi install npm:pi-completion
```

在 pi 中执行：

```text
/completion-install
```

该扩展会识别 Bash 或 Zsh，并显示对应的安装命令。如果无法识别 Shell，则会列出所有受支持 Shell 的命令。扩展只提供安装指引；实际安装由 `pi-completion install` 完成。

### 补全版本提醒

当 pi 在交互式 TUI 模式启动时，扩展会检查已加载的补全是否与当前 Pi 的 CLI 匹配。CLI 未改变的版本可以共享补全定义，例如 Pi 1.7.0 和 1.8.0。补全定义过旧或面向更新的 Pi 版本时，扩展会发出提醒。

版本比较使用 Shell 加载补全脚本时设置的 `PI_COMPLETION_VERSION`。它不会检查包注册表中是否有更新的发布版本。如果没有加载补全，扩展最多会在三个 pi 会话中显示安装提醒。

## 更新

Bash 和 PowerShell 会在 Shell 启动时选择补全定义。Zsh 会写入所选定义的副本，因此切换 Pi 版本后需重新运行 `pi-completion install zsh`。如果需要较新 Pi 版本的补全，请先更新 `pi-completion`：

```bash
bun add --global pi-completion@latest
pi-completion install bash  # 或 zsh / pwsh
```

低于 1.0.0 的 Pi 版本需要较早的 `pi-completion` 发行版。如果 `PATH` 上找不到 `pi`，则使用包内最新的补全定义。

## 卸载

使用以下命令移除由工具管理的 Shell 启动配置块：

```bash
pi-completion uninstall bash
pi-completion uninstall zsh
pi-completion uninstall pwsh
```

Bash 和 PowerShell 会从对应配置文件中移除管理块。对于 Zsh，请按命令输出的提示删除 `_pi` 文件；如果仍存在，也请从 `~/.zshrc` 删除 `pi-completion` 配置块。

## 许可证

MIT
