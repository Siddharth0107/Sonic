const QUICK_REPLIES_BY_EMAIL = {
  'maratheurvashi74@gmail.com': ['Acha', 'Ha', 'Thik', 'Oyy'],
  'pathaksiddharth05659@gmail.com': ['Ha Baka 💕', 'I Love You ❤️💌💗💟'],
};

export function getQuickRepliesForUser(user) {
  const email = (user?.email || '').trim().toLowerCase();
  return QUICK_REPLIES_BY_EMAIL[email] || [];
}
