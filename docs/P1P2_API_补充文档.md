# CoPet P1/P2 API 补充文档

P0 API 见 [backend/API.md](../backend/API.md)。以下为 P1/P2 新增接口。除特别说明外，请求头使用 `Authorization: Bearer <token>`，响应仍为 `{ success, data }`。

## P1 情感陪伴

- `POST /api/companionship-records`
  - body: `{ pet_id|pet_ids, mood, content, media_ids, visibility: "private"|"public" }`
- `GET /api/companionship-records?pet_id=&visibility=`
- `GET /api/companionship-records/latest?pet_id=`
- `DELETE /api/companionship-records/:recordId`

公开陪伴记录会同步进入社区审核流；私密记录不会进入公开社区。

## P1 宠物纪念日

- `GET /api/anniversaries?pet_id=`：自动合并生日、到家日。
- `POST /api/anniversaries`：`{ pet_id, title, type, date, remind_days_before }`
- `PUT /api/anniversaries/:anniversaryId`
- `DELETE /api/anniversaries/:anniversaryId`
- `POST /api/anniversaries/:anniversaryId/reminder`
- `GET /api/anniversaries/cards/today?pet_id=`

## P1 健康趋势

- `GET /api/health-trends?pet_id=&range=week|month|year`
- `GET /api/health-stats?pet_id=&range=week|month|year`

返回体重趋势、饮食点位、就医/症状/疫苗/驱虫/洗澡/用药统计。无数据返回空数组和 0。

## P1 AI 个性化建议

- `GET /api/suggestions?pet_id=`
- `POST /api/suggestions/generate`：`{ pet_id }`
- `POST /api/suggestions/:suggestionId/dismiss`
- `POST /api/suggestions/:suggestionId/accept-reminder`

建议基于规则引擎，不作确定性医疗诊断；医疗、用药、症状建议固定包含安全边界。

## P1 家庭协同

- `GET /api/pets/:petId/members`
- `POST /api/pets/:petId/invites`
- `POST /api/family/invites/:token/accept`
- `PUT /api/pets/:petId/members/:memberId`
- `DELETE /api/pets/:petId/members/:memberId`

被移除成员的 `PetMember.status` 置为 `removed`，服务端权限工具不再承认其访问权限。

## P1 社区与互动

- `GET /api/community/posts?channel=&limit=`
- `POST /api/community/posts`
- `GET /api/community/posts/:postId`
- `DELETE /api/community/posts/:postId`
- `POST|DELETE /api/community/posts/:postId/like`
- `POST|DELETE /api/community/posts/:postId/favorite`
- `GET /api/community/posts/:postId/comments`
- `POST /api/community/posts/:postId/comments`
- `DELETE /api/community/comments/:commentId`
- `POST /api/community/reports`
- `GET /api/users/me/posts`
- `GET /api/users/me/favorites`

命中敏感词的内容进入 `pending`，不会直接公开；举报进入后台。

## P1 消息中心

- `GET /api/messages?type=&status=`
- `GET /api/messages/unread-count`
- `POST /api/messages/:messageId/read`
- `POST /api/messages/read-all`
- `GET|PUT /api/messages/settings`

消息类型：`reminder`、`interaction`、`system`、`audit`。通道：`inbox` 可用，`wechat/app` 预留。

## P1 管理后台

- `POST /api/admin/login`（免普通用户登录）
- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `GET /api/admin/contents?status=&type=`
- `POST /api/admin/contents/:contentId/approve`
- `POST /api/admin/contents/:contentId/take-down`
- `POST /api/admin/contents/:contentId/restore`
- `GET /api/admin/reports`
- `POST /api/admin/reports/:reportId/resolve`
- `GET /api/admin/feedbacks`
- `PUT /api/admin/feedbacks/:feedbackId`
- `POST /api/admin/users/:userId/ban`
- `POST /api/admin/users/:userId/unban`
- `GET /api/admin/audit-logs`

默认内测管理员：`admin / copet-admin`，可用 `ADMIN_USERNAME`、`ADMIN_PASSWORD` 环境变量覆盖。上线前必须改为密码 hash、HTTPS、登录限流。

## P1 App 化预留

- `POST /api/auth/bind-identity`
- `GET /api/auth/identities`
- `DELETE /api/auth/identities/:identityId`
- `GET /api/platform/capabilities`（免登录）

业务主键继续使用内部 `user_id`，媒体使用统一 URL，消息区分 `inbox/wechat/app` 通道。

## P2 基础版

### 年度报告

- `GET /api/annual-reports/:year?pet_id=`
- `POST /api/annual-reports/:year/share-token`

### 社交关系链

- `POST|DELETE /api/follows/users/:userId`
- `POST|DELETE /api/follows/pets/:petId`
- `GET /api/following`
- `GET /api/followers`
- `GET /api/community/following-feed`
- `GET /api/community/local-feed`

### 宠物服务

- `GET /api/services?type=&city=`（免登录）
- `GET /api/services/:serviceId`（免登录）
- `POST|DELETE /api/services/:serviceId/favorite`
- `POST /api/services/:serviceId/reviews`
- `GET /api/services/favorites`
- `POST /api/merchant-applications`

### 会员权益

- `GET /api/membership/status`
- `GET /api/membership/plans`（免登录）
- `POST /api/orders`
- `POST /api/orders/:orderId/pay/mock`
- `GET /api/rights/check?right=`

P2 当前为可演示基础版：支付为 mock，不接真实微信支付；服务平台不做真实交易、预约、结算。
