# JVB Deploy Tooling Design

## Intent

参考 `cloudmeet-jicofo` 为 `cloudmeet-jvb` 增加通用版本分配、release 构建发布、可选部署脚本及 `cloudmeet-jvb-help` 技能，形成 JVB 发布闭环。

## Goals

- 在 `deploy/` 增加有校验及测试的版本台账分配工具，顺序分配三段式数值版本。
- 增加 JVB 的手动 GitHub Actions 发布流程：仅允许从 `main` 分配并提交版本，构建 Maven archive，包装为 `cloudmeet-jvb-<version>.tar.gz` 并发布 GitHub Release。
- 增加显式确认后才执行的部署脚本及相关测试。
- 增加 `cloudmeet-jvb-help` 技能，负责触发和监控 release，并将可选部署交给用户。

## Non-goals / Boundaries

- 不修改 JVB Java/Kotlin 应用代码或 Maven 版本。
- 不让技能自行 SSH、上传文件或执行部署；部署只在用户自行运行脚本并确认后发生。
- 不因缺少部署环境配置而阻止构建或发布。

## Constraints

- 保持与 `cloudmeet-jicofo` 的目录和工作流设计一致，所有服务名、归档路径和环境变量改为 JVB。
- JVB Maven archive 为 `jvb/target/jitsi-videobridge-2.3-SNAPSHOT-archive.zip`。
- 部署参数使用 `JVB_HOST`、`JVB_SSH_USER`、`JVB_INSTALL_DIR`、`JVB_ARCHIVE`，可选服务名 `JVB_SERVICE_NAME`；服务默认名为 `jitsi-videobridge`。
- 版本台账初始值使用 `0.0.0`，release workflow 使用串行并发组避免重复分配。

## Approaches

1. **完整移植 Jicofo 发布/部署模式（推荐）**：工具、测试、部署脚本、发布 workflow 和 help skill 一起移植并适配 JVB，发布能力完整可用。
2. **只增加工具和 skill**：不新增 release workflow，版本分配没有自动消费方，也无法满足 help skill 的触发/监控职责，因此不采用。

## Design

- `deploy/version-ledger.cjs` 与测试负责严格校验 ledger、分配下一个版本并原子更新台账。
- `release-jvb.yml` 手动触发；allocate job 在 `main` 更新台账并提交，build job 检出该提交并运行 `mvn --batch-mode install`，从 JVB archive 解包再打 tarball，publish job 创建带版本号的 GitHub Release。
- `deploy/deploy-jvb.sh` 校验 JVB 环境变量、归档、命令和安全路径；显示目标并要求用户确认后才执行 scp/ssh 和 systemd 重启。脚本测试只静态检查关键防护与流程。
- `skills/cloudmeet-jvb-help/SKILL.md` 使用 GitHub Actions 工具触发一次并监控同一 run 至终态，成功后说明下载产物和用户自行部署步骤；不得 SSH 或执行脚本。
- 增加 workflow/skill 约束测试，验证分配、提交、构建、发布顺序及不得自动部署等边界。

## Builder decisions

- 版本台账沿用 Jicofo 的 `0.0.0` 起始值和增 patch 规则。
- JVB 部署 systemd 服务默认名采用 `jitsi-videobridge`，并保留 `JVB_SERVICE_NAME` 覆盖能力。
