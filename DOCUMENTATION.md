# 飞书机器人接入本地 Claude Code - 完整指南

## 概述

本文档介绍如何将 Claude Code 接入飞书机器人，实现通过飞书与本地 Claude Code 对话。

**技术架构：**
```
飞书 → Webhook → Node.js 服务 → 本地 Claude Code CLI → 返回回复 → 飞书
```

---

## 一、飞书应用创建与配置

### 1.1 创建应用

1. 打开 [飞书开放平台](https://open.feishu.cn/)
2. 点击「创建应用」
3. 填写应用名称（如 Claude 机器人）
4. 获取 **App ID** 和 **App Secret**

### 1.2 配置权限

进入应用 → **权限管理**，开通以下权限：

| 权限名称 | 权限标识 | 说明 |
|---------|---------|------|
| 发送消息 | `im:message:send_as_bot` | 以机器人身份发送消息 |
| 接收消息 | `im:message:receive` | 接收用户消息 |
| 读取用户 | `contact:user.base:readonly` | 获取用户基本信息 |

### 1.3 配置事件订阅

1. 进入应用 → **事件订阅**
2. 点击「创建订阅」
3. 填写请求地址（后续步骤获取）
4. 订阅事件：`im.message.receive_v1`
5. 点击保存

### 1.4 发布版本

进入 **版本管理与发布** → 创建新版本 → 填写版本号（1.0.0）→ 发布

---

## 二、环境准备

### 2.1 安装 Node.js

确保已安装 Node.js（v14+）：
```powershell
node --version
```

### 2.2 安装 ngrok

1. 下载 ngrok：https://ngrok.com/download
2. 解压得到 `ngrok.exe`
3. 配置 authtoken：
```powershell
./ngrok.exe config add-authtoken 你的authtoken
```

---

## 三、项目搭建

### 3.1 创建项目目录

```powershell
mkdir feishu-claude
cd feishu-claude
npm init -y
npm install express axios
```

### 3.2 配置 App 信息

编辑 `server.js`，填入你的飞书应用信息：

```javascript
const APP_ID = 'cli_xxxxxxxxxxxxx';    // 你的 App ID
const APP_SECRET = 'xxxxxxxxxxxxxx';   // 你的 App Secret
```

### 3.3 修改 CLAUDE_CODE_EXECPATH

找到代码中的路径配置，修改为你的 Claude Code 安装路径：

```javascript
CLAUDE_CODE_EXECPATH: 'C:\\Users\\你的用户名\\.local\\bin\\claude.exe'
```

---

## 四、启动服务

### 4.1 启动 ngrok

```powershell
./ngrok.exe http 3333
```

记录显示的 HTTPS 地址（如 `https://abc123.ngrok-free.dev`）

### 4.2 启动服务

```powershell
node server.js
```

### 4.3 配置飞书 Webhook

将 ngrok 地址填入飞书应用的事件订阅：

```
https://abc123.ngrok-free.dev/webhook
```

重新发布版本。

---

## 五、测试

在飞书中搜索你的应用，点击「发消息」即可对话。

---

## 六、代码详解

### 6.1 服务架构

```javascript
// 1. 接收飞书 Webhook 请求
// 2. 解析消息内容
// 3. 调用本地 Claude Code CLI
// 4. 将回复发送到飞书
```

### 6.2 关键函数

**调用 Claude Code：**
```javascript
function callClaudeCode(message) {
  // 使用 bash 管道将输入传给 Claude CLI
  const child = spawn('bash', ['-c', `echo "${prompt}" | claude --print -p ""`], {
    env: { CLAUDE_CODE_EXECPATH: '...' }
  });
  // 返回输出
}
```

**发送消息到飞书：**
```javascript
async function sendMessage(openId, text) {
  await axios.post(
    'https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=open_id',
    { receive_id: openId, msg_type: 'text', content: {...} },
    { headers: { Authorization: `Bearer ${token}` } }
  );
}
```

**去重机制：**
```javascript
const processedEvents = new Set();
// 检查 event_id 是否已处理
if (processedEvents.has(eventId)) return;
processedEvents.add(eventId);
```

---

## 七、常见问题

### Q1: 消息重复回复？
A: 服务已添加去重机制，使用 event_id 过滤重复请求。

### Q2: Claude 不回复？
A: 检查：
- ngrok 是否正常运行
- 服务是否启动
- 日志中的错误信息

### Q3: 如何保持长期运行？
A: 使用 PM2 或 Windows 服务管理器保持服务常驻。

### Q4: 每次重启 ngrok 地址会变？
A: 注册 ngrok 账号可获取固定域名，或使用付费计划。

---

## 八、完整代码

见 `server.js` 文件。

---

## 九、注意事项

1. **保持服务运行**：每次使用需要先启动 ngrok 和服务
2. **Token 有效期**：飞书 token 有时效性，代码会自动刷新
3. **安全考虑**：不要将 App Secret 提交到公开仓库
4. **网络要求**：ngrok 需要能访问飞书服务器

---

*文档版本：1.0*
*更新时间：2026-04-08*