export function formatTime(seconds) {
  if (!seconds || Number.isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

const GRADIENTS = [
  'from-[#FA243C] to-[#7B1FA2]',
  'from-[#0A84FF] to-[#5E5CE6]',
  'from-[#FF9F0A] to-[#FF375F]',
  'from-[#30D158] to-[#0A84FF]',
  'from-[#BF5AF2] to-[#FF375F]',
];

export function getTrackGradient(id = '') {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return GRADIENTS[sum % GRADIENTS.length];
}

export async function shareLink({ title, text, url, copyText, onCopied }) {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }

  try {
    await navigator.clipboard.writeText(copyText || url);
    onCopied?.('Share link copied to clipboard!');
  } catch {
    onCopied?.(copyText || url);
  }
}

