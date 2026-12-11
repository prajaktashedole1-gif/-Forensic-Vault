export function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try { return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return dateStr; }
}

export function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function truncateHash(hash) {
  if (!hash || hash.length < 20) return hash || '';
  return hash.slice(0, 8) + '...' + hash.slice(-8);
}

export function getStatusColor(status) {
  const m = { open: 'badge-open', in_progress: 'badge-in_progress', closed: 'badge-closed', archived: 'badge-archived' };
  return m[status] || 'badge-closed';
}

export function getPriorityColor(priority) {
  const m = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' };
  return m[priority] || 'badge-low';
}
