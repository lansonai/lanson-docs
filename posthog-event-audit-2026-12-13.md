# PostHog 埋点审计报告

**审计时间**：2026-12-13（基于最新代码，已 `git pull`）
**数据来源**：PostHog project `300383`（org `Lanson`）
**治理落点**：`docs/rules/analytics.md`（tower / caption / agent 三仓同步）

> ⚠️ 本报告取代同目录下基于旧代码的初版结论。初版误把「登录迁移导致的埋点净损失」判为「发版回归」，并因 HogQL 默认 100 行截断误判 33 个事件「从未上报」。均已修正。

---

## 一、总体数据

| 指标 | 数值 |
| --- | --- |
| 线上已定义事件（含系统） | 173 |
| 线上业务事件（非 `$`） | 155 |
| 近 30 天有流量 | 117 |
| 近 30 天零流量 | 48 |
| 近 30 天事件总量 | 173,673 |
| 最新代码事件名（6 个库） | 145 |
| 代码 ∩ 线上 | 80 |

**48 个零流量事件全部在历史上有过上报**，没有一个是「从未上报」。因此不能一律当死埋点删除。

---

## 二、事件量被 AI 日志淹没

```
145,859  $ai_generation          ← 84.0%
  3,852  macos_dictation_started
  3,665  macos_dictation_completed
  2,573  keyboard_insert_invoked
  2,560  voice_transcription_succeeded
  2,549  voice_session_started
  2,199  auth_session_established
```

`$ai_generation` 是 LLM observability 事件，占 84%。产品行为事件合计不到 16%，导致计费成本、信噪比、异常告警三项全部失真。

---

## 三、核心发现：登录迁移造成埋点净损失

### 3.1 两次迁移，同一模式

| 代码库 | 提交 | 日期 | 删除埋点 | 补回 |
| --- | --- | --- | --- | --- |
| `lanson-tower` | `297f1d0` | 2026-11-16 | 11 处 | 3 |
| `lanson-caption` | `7ca41dc` | 2026-12-10 | 12 处 | 4 |
| `lanson-agent` | `48be94a` | 2026-12-10 | 11 处 | 4 |

删除的具体事件：

```
auth_login_started          ×1
auth_login_succeeded        ×2
auth_login_failed           ×7      ← 失败路径全部丢失
auth_login_method_selected  ×1
```

### 3.2 当前 auth 埋点形状

tower / caption / agent 现在只有 **4 个** auth 事件：

```
auth_sign_in_started
auth_session_established
auth_signed_out
auth_login_blocked_deletion
```

**无法回答「用户点了登录但失败了」**——`auth_login_failed` 全线消失。

### 3.3 线上数据佐证

近 30 天：

```
  2,199  auth_session_established    ← 登录在发生
    216  auth_oauth_started
    149  auth_sign_in_started         ← 只有 tower 在报
    139  auth_oauth_browser_canceled
    129  auth_login_canceled          ← expo
     81  auth_login_success           ← expo
     42  auth_login_failure           ← expo
     20  auth_login_started           ← 旧名残留
      3  auth_login_succeeded         ← 旧名残留
```

同一语义至少 4 套命名并存。

### 3.4 `lanson-auth` 零埋点（根本问题）

`lanson-auth` 全仓无 PostHog 引用。托管登录页 `auth.lansonai.com` 是跨产品共享入口，但不上报任何事件。

迁移把登录责任转移到了一个**没有埋点的服务**上——这是埋点缺口的根源。用户在 IdP 选了什么 provider、验证码发几次、密码错几次、放弃在哪一步，全部不可见。

### 3.5 `user_signed_in` 静默 222 天

`lanson-dashboard-react/src/contexts/AuthContext.tsx:246,337` 仍在调用，历史 4,339 次，2026-05-04 后彻底静默。dashboard 登录埋点已失效。

---

## 四、48 个零流量事件分类

按沉默时长分四档，处理方式不同。

### A. 32-35 天（20 个）— 迁移期低频，非回归

`billing_purchase_succeeded`、`media_translation_started`、`media_public_share_created`、`trial_offer_purchase_clicked`、`billing_restore_started` 等。

这批历史次数极低（多数 1-5 次），集中在 2026-11-09~11 首次出现，说明是**新版埋点上线后验证过一两次，之后没再触发**。需产品侧确认对应功能的真实使用率，判断是低频正常还是代码路径未接通。

### B. 52-79 天（5 个）

`realtime_session_failed`、`subscription_purchase_succeeded`、`page_duration`、`video_progress`、`rc_trial_converted_event`。

`page_duration` / `video_progress` 来自官网，挂在 cookie consent 后面，低频属预期。

### C. 130-179 天（13 个）— 功能下线

| 沉默 | 历史 | 事件 |
| --- | --- | --- |
| 130d | 215 | `voice_web_ready` |
| 130d | 71 | `voice_command` |
| 130d | 39 | `voice_recording_started` |
| 130d | 21 | `voice_stage_changed` |
| 130d | 15 | `voice_session_error` |
| 134d | 3 | `voice_transcript` / `voice_session_completed` |
| 143d | 197 | `auth_browser_session_canceled` |
| 179d | 35 | `auth_browser_session_success` |
| 177d | 23/21 | `subscription_purchase_failed` / `_restore_failed` |
| 178d | 2/2 | `subscription_web_checkout_opened` / `_started` |
| 173d | 2 | `multica_api_key_probe` |

`voice_*` 7 个事件在 2026-08-05 同日停止，是明确的功能下线或埋点移除。这批代码不在本工作区。

### D. 209-273 天（10 个）— 上古遗留

| 沉默 | 历史 | 事件 |
| --- | --- | --- |
| 222d | **4,339** | **`user_signed_in`** |
| 223d | 51 | `user_signed_out` |
| 227d | 3 | `user_logged_in` |
| 233d | 24 | `subscription_checkout_started` |
| 230d | 7 | `audio_live_activity_orphan_cleanup` |
| 209/214d | 14/5 | `auth_otp_requested` / `_verified` |
| 262d | 15 | `monitoring_filters_applied` |
| 273d | 53 | `monitoring_tab_changed` |

---

## 五、代码与线上双向差异

### 5.1 代码有、线上零流量（65 个）

包含跨 app 重名：

| 语义 | tower/caption/agent | expo | dashboard |
| --- | --- | --- | --- |
| 登录成功 | `auth_login_succeeded`（已删） | `auth_login_success` | `user_signed_in` |
| 购买成功 | `billing_purchase_succeeded` | `subscription_purchase_succeeded` | — |
| 订阅页浏览 | `paywall_viewed` | `subscription_page_viewed` | — |

### 5.2 线上有、本工作区无代码（75 个）

```
macos_*        18 个   ← macOS 客户端
voice_*         9 个   ← 语音，2026-08 停
keyboard_*      5 个   ← 键盘扩展
rc_*           10 个   ← RevenueCat webhook
Application *   5 个   ← RN 生命周期
auth_*          9 个   ← 旧命名残留
其余           19 个
```

本工作区 grep 全部落空 → 有未检出的代码库在往同一项目上报。

---

## 六、治理动作（已落地）

1. 新建 `docs/rules/analytics.md`，同步到 tower / caption / agent 三仓
2. 三仓 `docs/rules/README.md` 索引已登记
3. 待办清单见该文档 §4（P0：拆 `$ai_generation`、补 auth 失败埋点、修 `user_signed_in`、`lanson-auth` 加埋点）

---

## 七、审计方法踩坑

HogQL 默认返回 100 行。初版审计未加 `LIMIT`，导致 33 个事件被误判为「从未上报」，结论完全相反。

**任何 `GROUP BY event` 查询必须显式 `LIMIT 500` 以上。**
