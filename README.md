# Aster 连接插件

每个插件是 `plugins/<id>.json`。宿主只解释 SDK 1 和 2 定义的字段，拒绝附带脚本、任意网址和未知字段。接口凭证留在宿主。运行 Node.js 24.2+ 和 pnpm，执行 `pnpm install --frozen-lockfile`、`pnpm test`。测试使用临时密钥，不需要发布权限。

| 文件         | 宿主能力                                   |
| ------------ | ------------------------------------------ |
| api-key.json | 默认安装，定义自定义连接的协议             |
| chatgpt.json | Pi 官方 OpenAI OAuth，映射订阅模型列表     |
| newapi.json  | 用户名、分组字典，按创建记录确认分组密钥   |
| sub2api.json | 邮箱、订阅分组和独立倍率，直接返回分组密钥 |

SDK 2 的 provider 插件覆盖 OpenRouter、TypeSafe、OpenAI、Anthropic、Google、DeepSeek、xAI、Mistral、Groq 和本地模型。api 选择默认协议，modelHint 和 exampleModel 提供输入提示和示例。decisionModel 声明可通过 System One 添加的决策模型。比如 openrouter.json 同时提供 Pi 对话和 Jev 决策，typesafe.json 默认只提供决策。认证和默认地址由宿主控制。新增同协议的供应商时，复制对应声明并更改 id、展示信息与模型。Pi 原生协议需要宿主的 Pi 目录支持对应 id，兼容协议可由用户填写地址。内置副本由 Aster 随应用分发，更新不覆盖已有连接。

新增同协议的站点时复制相近的 gateway 文件，调整 id、名称、相对路径与字段映射。请求限定在用户指定的 HTTPS 站点，字段和长度限制见 [SDK](sdk.ts)。修改已有插件时只递增该文件的三段数字版本。新增宿主能力需先更新 Aster 的 SDK 副本并保持旧版本可用。

## 发布

合并后由维护者在 main 手动运行 Connection plugins。工作流先通过两个平台的测试，再在仅限 main 的 release 环境中使用 PLUGIN_SIGNING_KEY（Ed25519 PKCS#8 PEM）。公钥必须与 publisher.pem 及宿主内置公钥一致。轮换前先更新宿主信任配置，旧安装包也需要迁移。

每个 Release 包含旧版目录 registry.json（仅 SDK 1）、新版目录 registry-v2.json（包含两个版本）和独立的 <id>-<version>.json 文件。签名覆盖 UTF-8 编码的 JSON.stringify(payload)，索引按 SHA-256 固定完整包的字节。宿主从最新索引选择插件，按索引中的 tag 下载对应文件。版本必须高于本地版本，修复时使用新版本号。PR 检查不会发布。
