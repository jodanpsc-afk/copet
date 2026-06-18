# CoPet P0 API 文档

Base URL: `http://127.0.0.1:3000`

认证：除特别说明外，请求头使用 `Authorization: Bearer <token>`。所有业务接口使用内部 `user_id`，不把 `openid` 作为业务主键。

## 通用响应

```json
{ "success": true, "data": {} }
```

错误：

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "..." } }
```

## Auth / User / Mine

- `POST /api/auth/wechat-login`（免登录）
  - body: `{ code, openid?, unionid?, nickname?, avatar? }`
  - response: `{ token, user }`
- `POST /api/auth/bind-phone`
  - body: `{ phone }`
- `POST /api/auth/logout`
  - 服务端会撤销当前 session，旧 token 再访问业务接口返回 401。
- `GET /api/users/me`
- `PUT /api/users/me`
  - body: `{ nickname, avatar, gender, city, pet_role, community_name }`
- `PUT /api/users/me/privacy`
  - body: `{ default_diary_visibility: "private"|"public", allow_follow, show_same_city }`
- `POST /api/feedbacks`
  - body: `{ type, content, contact }`
- `GET /api/agreement/:type`（免登录）
  - `type`: `user` / `privacy` / `ai` / `about`

## Pets

- `GET /api/pets`
- `GET /api/pets/default`
- `POST /api/pets`
  - body: `{ name*, type*, avatar, breed, gender, birth_date, home_date, weight, is_default }`
- `GET /api/pets/:petId`
- `PUT /api/pets/:petId`
- `POST /api/pets/:petId/default`
- `POST /api/pets/:petId/archive`
- `DELETE /api/pets/:petId`

权限：所有宠物相关接口都校验当前用户是否为 owner 或 PetMember；删除/归档/编辑要求 owner。

## Media

- `POST /api/media/upload`
  - body: `{ mime_type, data(base64), biz_type?, biz_id?, visibility? }`
  - 图片限制 8MB，视频限制 80MB；支持失败重试（重复调用）和统一 URL。
- `GET /api/media?biz_type=diary`
- `GET /api/media/:mediaKey/content` 授权访问媒体内容（`mediaKey` 可为 `id` 或 `file_name`）
- `GET /uploads/:filename` 仅保留公开媒体的兼容静态访问；私密媒体会返回 403

## Records

### Diary

- `POST /api/diaries`
  - body: `{ pet_ids*, content*, type, mood, visibility, topic_tags, media_ids }`
- `GET /api/diaries?pet_id=&type=`
- `DELETE /api/diaries/:diaryId`

私密日记只在用户本人或授权成员记录流中可见；公开日记可被 P1 社区扩展消费。媒体 ID 会在写入日记/健康记录前完成归属与存在性校验；非法 `media_id` 不会落业务脏数据。

### Health

- `POST /api/health-records`
  - body: `{ pet_id*, type*, record_date, data, remark, media_ids, next_reminder_time? }`
  - `type`: `vaccine/deworm/weight/bath/medical/medication/symptom`
- `GET /api/health-records?pet_id=&type=`
- `PUT /api/health-records/:recordId`
  - body: `{ type?, record_date?, data?, remark?, media_ids? }`
- `DELETE /api/health-records/:recordId`
  - 删除由该健康记录自动生成的未完成提醒时，会同步取消该提醒。

疫苗、驱虫、洗澡、用药等可通过 `next_reminder_time` 自动生成提醒。

### Feeding

- `POST /api/feeding-records`
  - body: `{ pet_id*, food_type*, amount, brand, record_time, remark }`
- `GET /api/feeding-records?pet_id=`

危险食物（巧克力、葡萄、洋葱等）会返回 warning。

### Timeline

- `GET /api/timeline?pet_id=`
  - 聚合 diary / health / feeding，按时间倒序。

## Reminders / Todo

- `POST /api/reminders`
  - body: `{ pet_id*, type*, title, due_time*, repeat_rule, advance_minutes, remark, subscribe_message_enabled, completion_record }`
  - `type`: 疫苗、驱虫、洗澡、体重、用药、复诊、喂食、饮水、换粮
  - `repeat_rule`: `none/daily/weekly/monthly` 或 `{ type, interval }`
- `GET /api/reminders?pet_id=`
- `PUT /api/reminders/:reminderId`
- `DELETE /api/reminders/:reminderId`
- `GET /api/todos/today?date=YYYY-MM-DD`
- `POST /api/todos/:taskId/complete`
  - body: `{ create_record?, amount?, note? }`
- `POST /api/todos/:taskId/skip`
- `POST /api/todos/:taskId/snooze`
  - body: `{ days: 1 }`

周期提醒完成后会计算下一次 `next_due_time`；一次性提醒完成后置为 `done`。完成/跳过/延期接口对非 pending 待办幂等返回当前状态，不会重复推进周期。

## Home

- `GET /api/home?pet_id=`
  - response: `{ user_state, pets, current_pet, today_todos, latest_timeline, latest_health_records, quick_actions }`

## AI Assistant

- `POST /api/ai/chat`
  - body: `{ pet_id?, session_id?, question* }`
  - response: `{ session, messages, answer, source, disclaimer }`
- `GET /api/ai/sessions`
- `GET /api/ai/sessions/:sessionId`

AI 安全：疾病、用药、急症类问题强制追加“AI 建议不能替代专业兽医诊断；严重或急性情况请及时就医”。若配置 `AI_API_KEY` 且安装 `@anthropic-ai/sdk`，会调用 Claude；否则使用本地安全兜底回答，保证内测链路可跑。

## Analytics

关键业务操作自动写入 `EventLog`：登录、建档、切宠、上传媒体、写日记、健康记录、喂养记录、设提醒、完成提醒、AI 提问、反馈。
