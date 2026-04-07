# 飞书机器人接入本地 Claude Code 教程

## 环境要求
- Windows 系统
- 已安装 Claude Code (`claude` 命令可用)
- Node.js 已安装

---

## 第一步：创建飞书应用

1. 打开 https://open.feishu.cn/ 登录
2. 进入「应用开发」→ 点击「创建应用」
3. 填写应用名称（如 Claude 机器人）
4. 获取 **App ID** 和 **App Secret**（后面用到）

---

## 第二步：配置飞书应用

### 1. 添加应用权限
进入应用 → **权限管理** → 开通以下权限：
- `im:message:send_as_bot` - 发送消息
- `im:message:receive` - 接收消息
- `contact:user.base:readonly` - 读取用户基本信息

### 2. 配置事件订阅
进入应用 → **事件订阅**：
- 点击「创建订阅」
- 请求地址 URL 填：`https://你的ngrok地址/webhook`
- 订阅事件：`im.message.receive_v1`
- 点击保存

### 3. 发布版本
进入 **版本管理与发布** → 创建新版本 → 填写版本号 → 发布

---

## 第三步：下载并配置工具

### 1. 创建项目目录
```powershell
mkdir feishu-claude
cd feishu-claude
```

### 2. 初始化项目
```powershell
npm init -y
npm install express axios
```

### 3. 下载 ngrok
从 https://ngrok.com/download 下载 Windows 版本，解压得到 `ngrok.exe`

---

## 第四步：创建服务代码

创建 `server.js` 文件：

```javascript
const http = require('http');
const { spawn } = require('child_process');
const axios = require('axios');
const path = require('path');

const APP_ID = '你的AppID';
const APP_SECRET = '你的AppSecret';

let tenantToken = '';

// 获取飞书 token
async function getTenantToken() {
  try {
    const response = await axios.post('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
      app_id: APP_ID,
      app_secret: APP_SECRET
    });
    if (response.data.code === 0) {
      tenantToken = response.data.tenant_access_token;
      console.log('✓ 获取到飞书 token');
      return tenantToken;
    }
  } catch (e) {
    console.error('获取 token 失败:', e.message);
  }
  return null;
}

// 调用本地 Claude Code
function callClaudeCode(message) {
  return new Promise((resolve) => {
    console.log('正在调用 Claude Code...');

    const { spawn } = require('child_process');
    const prompt = message.substring(0, 150);

    const env = {
      ...process.env,
      CLAUDE_CODE_EXECPATH: 'C:\\Users\\你的用户名\\.local\\bin\\claude.exe',
      CLAUDECODE: '1'
    };

    const child = spawn('bash', ['-c', `echo "${prompt}" | claude --print -p ""`], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: env,
      cwd: process.env.USERPROFILE
    });

    let output = '';
    let errorOutput = '';

    child.stdout.on('data', (data) => {
      output += data.toString();
    });

    child.stderr.on('data', (data) => {
      const txt = data.toString();
      if (!txt.includes('Warning')) {
        errorOutput += txt;
      }
    });

    child.on('error', (err) => {
      console.error('启动失败:', err.message);
      resolve('我在');
    });

    child.on('close', (code) => {
      setTimeout(() => {
        if (output && output.trim() && !output.includes('Warning')) {
          const result = output.trim().split('\n').filter(l => l.trim()).join(' ').substring(0, 200);
          resolve(result || '我听到了');
        } else {
          resolve(errorOutput || '我听到了');
        }
      }, 500);
    });

    setTimeout(() => {
      child.kill();
    }, 15000);
  });
}

// 去重机制
const processedEvents = new Set();

// 发送消息
async function sendMessage(openId, text) {
  if (!tenantToken) await getTenantToken();
  try {
    const response = await axios.post(
      `https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=open_id`,
      {
        receive_id: openId,
        msg_type: 'text',
        content: JSON.stringify({ text: text.slice(0, 5000) })
      },
      {
        headers: {
          Authorization: `Bearer ${tenantToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    console.log('✓ 消息已发送');
  } catch (e) {
    console.error('发送失败:', e.response?.status);
  }
}

// 创建服务器
const server = http.createServer(async (req, res) => {
  if (req.url === '/webhook' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const data = JSON.parse(body);
        const { header, event, challenge } = data;

        // 验证 URL
        if (challenge) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ challenge }));
          return;
        }

        if (header?.event_type === 'im.message.receive_v1' && event?.message?.message_type === 'text') {
          const eventId = header.event_id;

          // 去重
          if (processedEvents.has(eventId)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ code: 0 }));
            return;
          }
          processedEvents.add(eventId);
          if (processedEvents.size > 100) processedEvents.clear();

          const userId = event.sender?.sender_id?.open_id;
          const content = JSON.parse(event.message.content).text;
          console.log('收到消息:', content);

          if (userId) {
            const reply = await callClaudeCode(content + ' (请用中文回复)');
            console.log('Claude 回复:', reply.slice(0, 30));
            await sendMessage(userId, reply);
          }
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 0 }));
      } catch (e) {
        console.error('处理错误:', e.message);
        res.writeHead(200);
        res.end(JSON.stringify({ code: 0 }));
      }
    });
  } else {
    res.writeHead(200);
    res.end('飞书 Claude 机器人服务运行中');
  }
});

const PORT = 3333;
server.listen(PORT, async () => {
  console.log(`服务启动: http://localhost:${PORT}`);
  await getTenantToken();
});
```

---

## 第五步：启动服务

### 1. 启动 ngrok（提供公网访问）
```powershell
./ngrok.exe http 3333
```
记录下显示的 HTTPS 地址

### 2. 启动服务
```powershell
node server.js
```

---

## 第六步：更新飞书配置

把 ngrok 的 HTTPS 地址填到飞书应用的「事件订阅」中：
```
https://xxx.ngrok-free.dev/webhook
```

然后重新发布版本。

---

## 第七步：测试

在飞书中搜索你的应用，点击「发消息」，就可以和 Claude 对话了！

---

## 常见问题

### 1. 消息重复回复
- 服务已添加去重机制，使用 event_id 过滤重复请求

### 2. Claude 不回复
- 检查 ngrok 是否正常运行
- 检查服务是否启动在正确端口
- 查看服务日志排查问题

### 3. 每次重启需要重新配置 ngrok
- 可以注册 ngrok 账号，保存 authtoken 避免每次重新认证