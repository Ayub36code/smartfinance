// src/controllers/notificationsController.js
const notificationService = require("../services/notificationService");

async function getNotifications(req, res) {
  try {
    const { limit = 20, unreadOnly } = req.query;
    const notifications = await notificationService.getUserNotifications(
      req.userId,
      parseInt(limit)
    );
    const filtered = unreadOnly === "true"
      ? notifications.filter(n => !n.isRead)
      : notifications;

    const unreadCount = notifications.filter(n => !n.isRead).length;
    res.json({ success: true, data: filtered, unreadCount });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function markRead(req, res) {
  try {
    await notificationService.markRead(req.params.id);
    res.json({ success: true, message: "Notification marked as read" });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function markAllRead(req, res) {
  try {
    const { prisma } = require("../config/database");
    await prisma.notification.updateMany({
      where: { userId: req.userId, isRead: false },
      data: { isRead: true },
    });
    res.json({ success: true, message: "All notifications marked as read" });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

module.exports = { getNotifications, markRead, markAllRead };
