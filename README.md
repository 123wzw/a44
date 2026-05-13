# 日志监控桌面应用

基于 Tauri v2 + React + TypeScript + Zustand 开发的日志监控桌面应用。

## 功能特性

- **文件监听**：实时监听本地日志文件变化
- **数据显示**：前端实时显示新增日志内容
- **基础分析**：实时统计 ERROR 和 WARNING 日志出现次数
- **状态持久化**：应用重启后记住上次监听的文件路径

## 环境要求

- Node.js 18+
- Rust 1.70+
- Windows / macOS / Linux

## 安装依赖

```bash
# 安装前端依赖
npm install

# 安装 Rust 依赖（自动处理）
```

## 运行开发模式

```bash
npm run tauri dev
```

## 构建生产版本

```bash
npm run tauri build
```

## 项目结构

```
.
├── src/                      # 前端源代码
│   ├── App.tsx              # 主应用组件
│   ├── main.tsx             # 应用入口
│   ├── store.ts             # Zustand 状态管理
│   ├── index.css            # 全局样式
│   └── vite-env.d.ts        # TypeScript 声明
├── src-tauri/               # Tauri Rust 后端
│   ├── src/
│   │   └── main.rs          # Rust 主文件
│   ├── Cargo.toml           # Rust 依赖配置
│   └── tauri.conf.json      # Tauri 配置文件
├── index.html               # HTML 入口
├── package.json             # Node.js 依赖
├── tsconfig.json            # TypeScript 配置
└── vite.config.ts           # Vite 配置
```

## 使用说明

1. 点击"选择日志文件"按钮选择要监听的日志文件
2. 点击"开始监听"按钮开始监听文件变化
3. 当日志文件内容变化时，会自动显示新增的日志内容
4. 顶部统计面板会实时显示错误和警告的数量
5. 应用关闭后重新打开会自动记住上次监听的文件路径

## 调试

应用中添加了详细的日志输出，可以在以下位置查看：

- **前端控制台**：浏览器开发者工具（按 F12）
- **Rust 后端输出**：运行 `npm run tauri dev` 的终端窗口

## 修复内容

### 1. Rust 后端命令修复
- 修复了 `#[tauri::command]` 宏的使用
- 修正了 `RecommendedWatcher::new()` 的调用方式，添加了 `Config::default()` 参数
- 添加了 `is_create()` 事件监听，覆盖更多文件变化场景
- 添加了详细的调试日志输出

### 2. 前端事件监听修复
- 修正了 Tauri API 的导入路径
- 添加了详细的控制台日志便于调试
- 确保 `listen` 函数在组件挂载时正确设置

### 3. 状态持久化修复
- Zustand 的 `persist` 中间件配置正确
- 使用 `localStorage` 存储文件路径
- 应用启动时自动读取并开始监听上次的文件
