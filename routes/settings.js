const express = require('express');
const router = express.Router();
const { readData, writeData, requireAuth, requireAdmin } = require('../utils');

// 设置页面
router.get('/settings', requireAdmin, (req, res) => {
  const settings = readData('settings.json');
  const users = readData('users.json');
  res.render('settings', { settings, users, user: req.session.user });
});

// 保存设置
router.post('/settings', requireAdmin, (req, res) => {
  const settings = readData('settings.json');
  const { storeName, storePhone, storeAddress, slaHours, reportTitle, aiModel, aiApiKey, aiBaseUrl } = req.body;
  
  if (storeName !== undefined) settings.storeName = storeName;
  if (storePhone !== undefined) settings.storePhone = storePhone;
  if (storeAddress !== undefined) settings.storeAddress = storeAddress;
  if (slaHours !== undefined) settings.slaHours = parseInt(slaHours) || 24;
  if (reportTitle !== undefined) settings.reportTitle = reportTitle;
  if (aiModel !== undefined) settings.aiModel = aiModel;
  if (aiApiKey !== undefined) settings.aiApiKey = aiApiKey;
  if (aiBaseUrl !== undefined) settings.aiBaseUrl = aiBaseUrl;
  
  writeData('settings.json', settings);
  res.redirect('/settings?success=设置已保存');
});

module.exports = router;
