# 网络平台部 · Overlay 业务体系与运营分析

纯 HTML、CSS、JavaScript 工作台，无需安装前端依赖。解压后保留目录结构并打开 index.html。推荐在项目目录运行以下命令，使用固定地址 http://127.0.0.1:8000/ 访问。

    python3 -m http.server 8000 --bind 127.0.0.1

## 数据与备份

首次使用加载演示数据。编辑内容保存在当前浏览器的 localStorage，键名为 overlay_business_architecture_v3。更换设备、浏览器、端口或文件路径后，原有记录可能不可见。迁移前先「导出数据」，在新页面「导入」可信的 V3 JSON 备份。导入会覆盖当前记录。未接入真实业务系统、数据库或多人权限服务。

## 修改与交付

index.html 按依赖顺序加载普通脚本，便于离线使用。src/seed.js 存放演示数据，model.js 负责状态和评价计算，ui.js 提供公共控件，app.js 管理导航、渲染和导入导出。

| 页面 | src 下的脚本 |
| --- | --- |
| 整体运行总览 | overview.js |
| 业务体系 | business.js |
| 岗位与人员 | people.js |
| 流程与关联关系 | relationships.js、canvas.js |
| 运行评价 | reviews.js |
| 主动运营与规划 | planning.js |

样式位于 styles 目录。修改源码后运行 `python3 build.py` 生成可独立分发的 dist/Overlay.html。单文件包含全部演示数据，分享前请检查内容。

## 浏览器测试

安装 Python 的 playwright 包及 Chromium 后运行 `python3 tests/smoke.py`。测试在临时浏览器会话中检查 16 个视图、画布文本持久化、快照和 JSON 导入导出。可将原型 HTML 路径作为第一个参数，额外对比各视图正文。
