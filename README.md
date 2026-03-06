# Premium Wellness OS

一个基于 Flask + SQLite 构建的轻量级健身 / 减脂追踪应用，采用 `Premium Wellness OS` 风格界面，聚合每日打卡、代谢预算、趋势分析、饮食建议与目标规划。

项目适合：

- 个人健身记录与体重管理
- 双人 / 小团队协作打卡
- 作为 Flask + 原生前端的健康类项目模板
- 作为带有高审美 UI 的开源作品集项目

## 亮点

- `概览面板`：展示每日节律、执行率、热量预算、目标倒计时与提醒流
- `每日打卡`：记录体重、训练、热量、三大营养素、饮水、睡眠、步数与备注
- `智能计算`：自动估算 BMR、TDEE、每日热量目标与宏量营养建议
- `趋势分析`：体重曲线、热量结余、运动热力图、周 / 月总结、里程碑
- `方案设定`：配置目标体重、活动系数、目标类型、目标日期与每周节奏
- `高级界面`：Premium Wellness OS 风格、Liquid Glass 基底、精细层次与微动效

## 技术栈

- `Backend`: Flask
- `Database`: SQLite
- `Frontend`: HTML / CSS / Vanilla JavaScript
- `Charts`: Chart.js（CDN 引入）

## 项目结构

```text
.
├─ app.py                 # Flask 应用、数据库初始化、API 与业务逻辑
├─ templates/
│  └─ index.html          # 页面结构
├─ static/
│  ├─ css/
│  │  └─ style.css        # Premium Wellness OS 视觉系统
│  └─ js/
│     └─ app.js           # 前端渲染、交互、图表与动画
├─ .gitignore
└─ README.md
```

## 本地运行

### 1. 安装依赖

项目后端仅依赖 Flask：

```bash
python -m pip install flask
```

### 2. 启动项目

```bash
python app.py
```

默认启动地址：

```text
http://127.0.0.1:5000
```

## 数据说明

- 项目使用本地 `SQLite` 数据库 `daka.db`
- `daka.db` 已被 `.gitignore` 忽略，不建议提交到 GitHub
- 首次运行时会自动初始化数据库结构
- 当数据库为空时，会自动生成两个匿名示例用户：`大A`、`小A`

如果你需要一个完全干净的环境：

```bash
rm daka.db
```

Windows PowerShell：

```powershell
Remove-Item daka.db
```

下次启动时会自动重建数据库。

## 主要 API

- `GET /`：首页
- `GET /api/users`：获取用户列表
- `PUT /api/users/<id>`：更新用户方案
- `POST /api/checkin`：提交每日打卡
- `GET /api/checkins`：获取指定日期范围内的打卡记录
- `GET /api/stats`：获取概览数据
- `GET /api/weight-history`：获取体重 / 热量结余趋势数据
- `GET /api/heatmap`：获取热力图数据
- `GET /api/notifications/<id>`：获取指定用户提醒

## 适合开源发布的原因

- 无需前端构建工具，克隆即可运行
- 数据层简单透明，便于二次开发
- 默认示例数据已匿名化
- 本地数据库已排除，不会默认暴露个人历史记录
- 界面完成度高，适合直接作为展示型仓库发布

## 可继续扩展的方向

- 增加登录与多设备同步
- 支持更多身体指标：腰围、体脂率、静息心率等
- 增加周报导出与 PDF 分享
- 接入健康设备或 Apple Health / Health Connect 同步
- 增加英文版与深色主题细分模式

## License

如果你准备开源到 GitHub，可以根据你的需要补充 `MIT`、`Apache-2.0` 或其他许可证文件。

