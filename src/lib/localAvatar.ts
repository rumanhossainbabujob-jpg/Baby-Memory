const AVATAR_PREFIX = 'bm_member_avatar_';

export function getAvatarStorageKey(userId?: string): string {
  return userId ? `${AVATAR_PREFIX}${userId}` : '';
}

export function loadLocalAvatar(userId?: string): string {
  if (!userId) return '';
  try {
    const raw = window.localStorage.getItem(getAvatarStorageKey(userId)) || '';
    return raw.startsWith('data:image/') ? raw : '';
  } catch {
    return '';
  }
}

export function saveLocalAvatar(userId: string, dataUrl: string): void {
  if (!userId || !dataUrl.startsWith('data:image/')) return;
  try {
    window.localStorage.setItem(getAvatarStorageKey(userId), dataUrl);
  } catch {
    throw new Error('Could not save profile picture in browser storage.');
  }
}

export function clearLocalAvatar(userId?: string): void {
  if (!userId) return;
  try {
    window.localStorage.removeItem(getAvatarStorageKey(userId));
  } catch {
    // Ignore storage errors
  }
}

export function getNameInitial(fullName?: string, email?: string): string {
  const source = (fullName || email || 'U').trim();
  if (!source) return 'U';
  const chars = Array.from(source);
  return (chars[0] || 'U').toUpperCase();
}

export async function resizeImageToAvatarDataUrl(file: File): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is unavailable in this browser.');

    const srcMin = Math.min(img.width, img.height);
    const sx = Math.max(0, Math.floor((img.width - srcMin) / 2));
    const sy = Math.max(0, Math.floor((img.height - srcMin) / 2));

    ctx.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
