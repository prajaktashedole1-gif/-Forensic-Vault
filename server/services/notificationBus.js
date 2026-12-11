// Lightweight in-memory Server-Sent Events (SSE) broadcaster for real-time notifications
const clients = new Set();

function addClient(client) {
  clients.add(client);
}

function removeClient(client) {
  clients.delete(client);
}

function broadcastNotification(notification) {
  const payload = `event: notification\ndata: ${JSON.stringify(notification)}\n\n`;
  for (const client of clients) {
    try {
      // Deliver if broadcast (user_id == null) or specifically targeted
      const userMatches = notification.user_id == null || notification.user_id === client.userId;
      const roleMatches = notification.target_role == null || notification.target_role === client.role;
      if (userMatches && roleMatches) {
        client.res.write(payload);
      }
    } catch (e) {
      clients.delete(client);
    }
  }
}

module.exports = { addClient, removeClient, broadcastNotification };
