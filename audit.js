/**
 * audit.js — 操作审计中间件
 * 
 * 自动为 POST/PUT/DELETE 路由注入操作日志。
 * 
 * 用法:
 *   const audit = require('./audit');
 *   app.post('/api/xxx', audit('创建工单'), handler);
 *   app.post('/api/xxx', audit('编辑工单', { getDetail: (req) => '单号: '+req.body.no }), handler);
 */

const path = require('path');
const log = require('./logger');

/**
 * 审计日志中间件
 * @param {string} action - 操作名称，如 '创建工单', '编辑客户'
 * @param {object} opts - 可选配置
 * @param {function} opts.getDetail - (req, res) => 返回详情字符串
 * @param {function} opts.afterResponse - (req, res, body) => 响应后记录
 */
function audit(action, opts) {
  opts = opts || {};
  
  return (req, res, next) => {
    // 获取操作人
    const user = req.session?.user?.name || req.session?.techUser?.name || req.body?.operator || '系统';
    
    // 如果是 POST/PUT/DELETE，先记录日志
    const method = req.method.toUpperCase();
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
      // 生成详情
      let detail = opts.getDetail ? opts.getDetail(req) : '';
      if (!detail) {
        // 自动生成: 从请求体提取关键信息
        const bodyKeys = Object.keys(req.body || {});
        const keyFields = ['name', 'orderNo', 'saleNo', 'customerName', 'customerPhone', 'title', 'reason', 'returnNo'];
        const found = keyFields.find(k => req.body && req.body[k]);
        if (found) detail = (req.body[found] || '').toString().slice(0, 50);
        if (!detail && req.params && req.params.id) detail = 'ID: ' + req.params.id;
      }
      
      // 保存原始响应方法以便在响应后记录
      const originalJson = res.json;
      const originalSend = res.send;
      const originalRedirect = res.redirect;
      const startTime = Date.now();
      
      // 重写 res.json
      res.json = function(body) {
        const duration = Date.now() - startTime;
        const status = body && body.ok === false ? '失败' : '成功';
        log.info(`[审计] ${user} ${action} ${status}`, { detail, duration: duration+'ms', ip: req.ip });
        
        if (opts.afterResponse) opts.afterResponse(req, res, body);
        
        return originalJson.call(this, body);
      };
      
      // 重写 res.send
      res.send = function(body) {
        if (!res._auditLogged) {
          res._auditLogged = true;
          const duration = Date.now() - startTime;
          const status = res.statusCode >= 400 ? '失败' : '成功';
          log.info(`[审计] ${user} ${action} ${status}`, { detail, duration: duration+'ms', statusCode: res.statusCode, ip: req.ip });
          
          if (opts.afterResponse) opts.afterResponse(req, res, body);
        }
        return originalSend.call(this, body);
      };
      
      // 重写 res.redirect
      res.redirect = function(url) {
        if (!res._auditLogged) {
          res._auditLogged = true;
          const duration = Date.now() - startTime;
          log.info(`[审计] ${user} ${action} 成功(重定向)`, { detail, duration: duration+'ms', redirect: url, ip: req.ip });
          
          if (opts.afterResponse) opts.afterResponse(req, res, null);
        }
        return originalRedirect.call(this, url);
      };
    }
    
    next();
  };
}

/**
 * 快速创建审计日志（用于已有 handler 内部调用）
 * @param {object} req - express req
 * @param {string} action - 操作名称
 * @param {string} detail - 详情
 */
function logActionWithReq(req, action, detail) {
  const user = req.session?.user?.name || req.session?.techUser?.name || '系统';
  log.info(`[审计] ${user} ${action}`, detail);
}

module.exports = { audit, logActionWithReq };
