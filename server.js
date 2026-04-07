const http = require('http');
const { spawn, execSync } = require('child_process');
const axios = require('axios');
const path = require('path');

const APP_ID = 'cli_a95e63f20cf8dcb6';
const APP_SECRET = 'xKVOBYXzlJnFynsG01yTfgURYCTevLpf';

let tenantToken = '';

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

function callClaudeCode(message) {
  return new Promise((resolve) => {
    console.log('正在调用 Claude Code...');

    const { spawn } = require('child_process');
    const prompt = message.substring(0, 150);

    const env = {
      ...process.env,
      CLAUDE_CODE_EXECPATH: 'C:\\Users\\联想\\.local\\bin\\claude.exe',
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

    // 用 setTimeout 给一点时间让 stdout 数据完全到达
    child.on('close', (code) => {
      console.log('进程结束, code:', code);
      setTimeout(() => {
        console.log('检查输出, length:', output.length);
        if (output && output.trim() && !output.includes('Warning')) {
          const result = output.trim().split('\n').filter(l => l.trim()).join(' ').substring(0, 200);
          console.log('返回:', result);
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

// 去重：已处理的 event_id
const processedEvents = new Set();

async function sendMessage(openId, text) {
  if (!tenantToken) await getTenantToken();
  try {
    // receive_id_type 作为 URL 参数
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
    console.log('✓ 消息已发送', response.data);
  } catch (e) {
    console.error('发送失败:', e.response?.status, JSON.stringify(e.response?.data));
  }
}

const server = http.createServer(async (req, res) => {
  console.log('收到请求:', req.method, req.url);

  if (req.url === '/webhook' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      console.log('Body:', body.slice(0, 200));

      try {
        const data = JSON.parse(body);
        const { header, event, challenge } = data;

        if (challenge) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ challenge }));
          return;
        }

        if (header?.event_type === 'im.message.receive_v1' && event?.message?.message_type === 'text') {
          const eventId = header.event_id;

          // 去重：如果已经处理过这个 event，跳过
          if (processedEvents.has(eventId)) {
            console.log('跳过重复请求:', eventId);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ code: 0 }));
            return;
          }
          processedEvents.add(eventId);
          // 清理旧的
          if (processedEvents.size > 100) {
            processedEvents.clear();
          }

          const userId = event.sender?.sender_id?.open_id;
          const content = JSON.parse(event.message.content).text;
          console.log('收到消息:', content, 'userId:', userId);

          if (userId) {
            const reply = await callClaudeCode(content + ' (请用中文回复)');
            console.log('Claude 回复:', reply.slice(0, 50));
            await sendMessage(userId, reply);
          }
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 0 }));
      } catch (e) {
        console.error('处理错误:', e.message);
        res.writeHead(200, { 'Content-Type': 'application/json' });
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
  console.log(`\n🚀 服务启动: http://localhost:${PORT}`);
  await getTenantToken();
});