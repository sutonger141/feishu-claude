const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = require('docx');
const fs = require('fs');

const doc = new Document({
  sections: [{
    properties: {},
    children: [
      new Paragraph({
        text: "飞书机器人接入本地 Claude Code 教程",
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER
      }),
      new Paragraph({
        text: "让飞书与本地 Claude Code 直接对话",
        alignment: AlignmentType.CENTER
      }),
      new Paragraph({ text: "" }),
      new Paragraph({ text: "一、概述", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("本文档介绍如何将 Claude Code 接入飞书机器人，实现通过飞书与本地 Claude Code 对话。\n技术架构：飞书 → Webhook → Node.js 服务 → 本地 Claude Code CLI → 返回回复 → 飞书"),
      new Paragraph({ text: "二、环境要求", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("• Windows 系统\n• 已安装 Claude Code（claude 命令可用）\n• Node.js 已安装（v14+）\n• ngrok 已下载"),
      new Paragraph({ text: "三、第一步：创建飞书应用", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("1. 打开 https://open.feishu.cn/ 登录\n2. 进入「应用开发」→「创建应用」\n3. 填写应用名称（如 Claude 机器人）\n4. 获取 App ID 和 App Secret（后面用到）"),
      new Paragraph({ text: "四、第二步：配置飞书应用", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("1. 添加应用权限\n   进入应用 → 权限管理 → 开通以下权限：\n   • im:message:send_as_bot - 发送消息\n   • im:message:receive - 接收消息\n   • contact:user.base:readonly - 读取用户基本信息\n\n2. 配置事件订阅\n   进入应用 → 事件订阅：\n   • 点击「创建订阅」\n   • 请求地址 URL 填：https://你的ngrok地址/webhook\n   • 订阅事件：im.message.receive_v1\n   • 点击保存\n\n3. 发布版本\n   进入「版本管理与发布」→「创建新版本」→「发布」"),
      new Paragraph({ text: "五、第三步：创建项目", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("1. 创建项目目录\n   mkdir feishu-claude\n   cd feishu-claude\n   npm init -y\n   npm install express axios\n\n2. 下载 ngrok\n   从 https://ngrok.com/download 下载 Windows 版本"),
      new Paragraph({ text: "六、第四步：创建服务代码", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("创建 server.js 文件，将代码保存为 server.js 并填入你的 App ID 和 App Secret，以及 CLAUDE_CODE_EXECPATH 路径。"),
      new Paragraph({ text: "七、第五步：启动服务", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("1. 启动 ngrok（提供公网访问）\n   ./ngrok.exe http 3333\n   记录下显示的 HTTPS 地址\n\n2. 启动服务\n   node server.js"),
      new Paragraph({ text: "八、第六步：更新飞书配置", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("把 ngrok 的 HTTPS 地址填到飞书应用的「事件订阅」中，然后重新发布版本。"),
      new Paragraph({ text: "九、第七步：测试", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("在飞书中搜索你的应用，点击「发消息」，就可以和 Claude 对话了！"),
      new Paragraph({ text: "十、常见问题", heading: HeadingLevel.HEADING_1 }),
      new Paragraph("Q1: 消息重复回复？\nA: 服务已添加去重机制，使用 event_id 过滤重复请求\n\nQ2: Claude 不回复？\nA: 检查 ngrok 是否正常运行，服务是否启动在正确端口\n\nQ3: 每次重启需要重新配置 ngrok？\nA: 可以注册 ngrok 账号，保存 authtoken 避免每次重新认证")
    ]
  }]
});

Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync('C:/Users/联想/Desktop/飞书Claude接入教程.docx', buffer);
  console.log('Word 文档已保存到桌面');
});