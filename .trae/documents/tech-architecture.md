## 1. 架构设计

```mermaid
flowchart TB
    subgraph "前端 React + Vite"
        "Canvas仿真渲染器" --> "物理仿真引擎"
        "物理仿真引擎" --> "参数控制面板"
        "Canvas仿真渲染器" --> "数据仪表盘"
        "快照管理模块" --> "API Client"
    end
    subgraph "后端 Node.js + Express"
        "API Router" --> "参数服务"
        "API Router" --> "快照服务"
        "参数服务" --> "SQLite"
        "快照服务" --> "SQLite"
    end
    "API Client" --> "API Router"
```

## 2. 技术说明

- 前端：React@18 + tailwindcss@3 + vite + Canvas API
- 初始化工具：vite-init
- 后端：Express@4 + better-sqlite3
- 数据库：SQLite（文件存储，无需外部服务）
- 物理模型：前端JavaScript实现，基于简化Maxwell方程和Navier-Stokes方程

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 仿真主界面（Canvas + 控制面板 + 仪表盘） |
| /snapshots | 快照管理页面（列表、对比） |

## 4. API定义

### 4.1 搅拌参数

```typescript
interface StirringParams {
  id?: number;
  name: string;
  current: number;       // 电流 0-500 A
  frequency: number;     // 频率 1-10 Hz
  mode: 'rotary' | 'linear';  // 搅拌模式
  castingSpeed: number;  // 铸造速度 0.5-2.5 m/min
  createdAt: string;
}

// POST /api/params         保存搅拌参数
// GET  /api/params         获取所有参数记录
// GET  /api/params/:id     获取单条参数
// DELETE /api/params/:id   删除参数
```

### 4.2 流场快照

```typescript
interface FlowSnapshot {
  id?: number;
  paramId: number;
  name: string;
  velocityField: number[][];   // 速度场二维数组 [rows][cols] {vx, vy}
  lorentzField: number[][];   // 洛伦兹力场 [rows][cols] {fx, fy}
  meniscusProfile: number[];  // 弯月面轮廓高度数组
  maxVelocity: number;
  maxLorentzForce: number;
  meniscusHeightDiff: number;
  stirringPower: number;
  createdAt: string;
}

// POST /api/snapshots           保存流场快照
// GET  /api/snapshots           获取所有快照（含参数信息）
// GET  /api/snapshots/:id       获取单个快照详情
// DELETE /api/snapshots/:id     删除快照
// POST /api/snapshots/compare   对比两个快照
```

## 5. 服务器架构图

```mermaid
flowchart LR
    "Express Router" --> "ParamsController"
    "Express Router" --> "SnapshotController"
    "ParamsController" --> "ParamsService"
    "SnapshotController" --> "SnapshotService"
    "ParamsService" --> "ParamsRepository"
    "SnapshotService" --> "SnapshotRepository"
    "ParamsRepository" --> "SQLite DB"
    "SnapshotRepository" --> "SQLite DB"
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "StirringParams" {
        int id PK
        string name
        float current
        float frequency
        string mode
        float castingSpeed
        datetime createdAt
    }
    "FlowSnapshot" {
        int id PK
        int paramId FK
        string name
        text velocityField
        text lorentzField
        text meniscusProfile
        float maxVelocity
        float maxLorentzForce
        float meniscusHeightDiff
        float stirringPower
        datetime createdAt
    }
    "StirringParams" ||--o{ "FlowSnapshot" : "has"
```

### 6.2 数据定义语言

```sql
CREATE TABLE stirring_params (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  current REAL NOT NULL DEFAULT 200,
  frequency REAL NOT NULL DEFAULT 3,
  mode TEXT NOT NULL DEFAULT 'rotary',
  casting_speed REAL NOT NULL DEFAULT 1.2,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE flow_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  param_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  velocity_field TEXT NOT NULL,
  lorentz_field TEXT NOT NULL,
  meniscus_profile TEXT NOT NULL,
  max_velocity REAL NOT NULL,
  max_lorentz_force REAL NOT NULL,
  meniscus_height_diff REAL NOT NULL,
  stirring_power REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (param_id) REFERENCES stirring_params(id) ON DELETE CASCADE
);

CREATE INDEX idx_snapshots_param_id ON flow_snapshots(param_id);
CREATE INDEX idx_snapshots_created ON flow_snapshots(created_at);
```

## 7. 物理仿真模型说明

### 7.1 电磁场简化模型

基于行波磁场分析，在结晶器横截面内：
- 磁感应强度 B ∝ I / d（I为电流，d为距线圈距离）
- 旋转搅拌时 B 沿角向旋转：B(t) = B₀·sin(2πft + θ)
- 洛伦兹力 F = J × B，其中 J = σ(E + v×B)

### 7.2 流场简化模型

基于简化Navier-Stokes方程：
- 钢液旋转角速度 ω ∝ F_lorentz / (ρ·r)
- 弯月面高度 h(θ) = h₀ + Δh·cos(θ - ωt)，Δh ∝ ρω²r²/(2g)
- 考虑粘性衰减和壁面边界条件

### 7.3 实现策略

前端每帧计算：
1. 根据电流/频率/模式计算电磁场分布（网格化）
2. 由电磁场推导洛伦兹力场
3. 洛伦兹力驱动速度场迭代求解（松弛迭代5-10步）
4. 速度场更新粒子位置和弯月面轮廓
5. Canvas绘制：粒子、矢量箭头、弯月面曲线、色标
