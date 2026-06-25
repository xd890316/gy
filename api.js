/**
 * api.js — 统一 API 响应格式 + 请求校验
 * 
 * 标准化 { ok, msg, data } 响应格式。
 * 用法:
 *   const api = require('./api');
 *   api.ok(res, data, '操作成功');
 *   api.fail(res, '参数错误', 400);
 *   api.redirect(res, '/orders');
 *   api.validate(body, { name: 'required', age: 'number|min:18' });
 */

const log = require('./logger');

/**
 * 成功响应
 */
function apiOk(res, data, msg) {
  return res.json({ ok: true, msg: msg || 'ok', data: data });
}

/**
 * 失败响应
 */
function apiFail(res, msg, statusCode) {
  const code = statusCode || 400;
  return res.status(code).json({ ok: false, msg: msg || '请求失败', data: null });
}

/**
 * 服务器错误（500）- 记录日志
 */
function apiError(res, msg, detail) {
  const fullMsg = msg || '服务器内部错误';
  log.error(fullMsg, detail);
  return res.status(500).json({ ok: false, msg: fullMsg, data: null });
}

/**
 * 重定向（保持前后端一致）
 */
function apiRedirect(res, url) {
  return res.json({ ok: true, msg: 'redirect', data: { redirect: url } });
}

/**
 * 未授权
 */
function apiUnauthorized(res, msg) {
  return res.status(401).json({ ok: false, msg: msg || '未登录', data: null });
}

/**
 * 无权限
 */
function apiForbidden(res, msg) {
  return res.status(403).json({ ok: false, msg: msg || '权限不足', data: null });
}

/**
 * 分页数据
 */
function apiPage(res, list, total, page, pageSize) {
  return res.json({
    ok: true,
    msg: 'ok',
    data: {
      list: list,
      total: total,
      page: page,
      pageSize: pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  });
}

/**
 * 请求参数校验
 * 
 * 用法:
 *   const err = api.validate(req.body, { name: 'required', age: 'number|min:18' });
 *   if (err) return api.fail(res, err);
 * 
 * 规则格式: "required|type|min:N|max:N"
 *   required  — 必填，不能为空
 *   string    — 必须是字符串
 *   number    — 必须是数字
 *   phone     — 手机号格式
 *   min:N     — 最小值/最小长度
 *   max:N     — 最大值/最大长度
 *   email     — 邮箱格式
 *   in:a,b,c  — 必须在列表中
 */
function apiValidate(body, rules) {
  for (const [field, ruleStr] of Object.entries(rules)) {
    const val = body[field];
    const rules = ruleStr.split('|');
    
    // required: 值为空直接返回
    if (rules.includes('required')) {
      if (val === undefined || val === null || val === '') {
        return `"${field}" 不能为空`;
      }
    } else if (val === undefined || val === null || val === '') {
      continue; // 非必填且为空，跳过后续校验
    }

    // 类型校验
    const strVal = String(val);
    if (rules.includes('number') && isNaN(Number(val))) {
      return `"${field}" 必须是数字`;
    }
    if (rules.includes('phone') && !/^1\d{10}$/.test(strVal)) {
      return `"${field}" 手机号格式不正确`;
    }
    if (rules.includes('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) {
      return `"${field}" 邮箱格式不正确`;
    }

    // 长度/范围校验
    for (const r of rules) {
      if (r.startsWith('min:')) {
        const min = parseInt(r.slice(4));
        if (rules.includes('number') && Number(val) < min) {
          return `"${field}" 不能小于 ${min}`;
        }
        if (strVal.length < min) {
          return `"${field}" 长度不能少于 ${min}`;
        }
      }
      if (r.startsWith('max:')) {
        const max = parseInt(r.slice(4));
        if (rules.includes('number') && Number(val) > max) {
          return `"${field}" 不能大于 ${max}`;
        }
        if (strVal.length > max) {
          return `"${field}" 长度不能超过 ${max}`;
        }
      }
      if (r.startsWith('in:')) {
        const options = r.slice(3).split(',');
        if (!options.includes(strVal)) {
          return `"${field}" 只能是 ${options.join('、')}`;
        }
      }
    }
  }
  return null; // 校验通过
}

module.exports = { 
  ok: apiOk, fail: apiFail, error: apiError, 
  redirect: apiRedirect, unauthorized: apiUnauthorized, 
  forbidden: apiForbidden, page: apiPage,
  validate: apiValidate
};
