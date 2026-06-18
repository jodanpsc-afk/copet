function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function toDate(input) {
  if (!input) return null;
  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

function iso(date = new Date()) {
  return date.toISOString();
}

function dateOnly(input) {
  const date = toDate(input);
  return date ? date.toISOString().slice(0, 10) : null;
}

function addDays(input, days) {
  const date = toDate(input) || new Date();
  date.setDate(date.getDate() + days);
  return date;
}

function sameDate(a, b) {
  return dateOnly(a) === dateOnly(b);
}

function formatAge(birthDate) {
  const birth = toDate(birthDate);
  if (!birth) return '年龄待补充';
  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) return '年龄待补充';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years <= 0) return `${rest} 个月`;
  if (rest === 0) return `${years} 岁`;
  return `${years} 岁 ${rest} 个月`;
}

function companionshipDays(homeDate) {
  const home = toDate(homeDate);
  if (!home) return null;
  const start = new Date(home.toISOString().slice(0, 10));
  const now = new Date(todayDate());
  const diff = Math.floor((now - start) / (24 * 60 * 60 * 1000));
  return diff >= 0 ? diff : null;
}

function growthStage(pet) {
  const birth = toDate(pet.birth_date);
  if (!birth) return '阶段待补充';
  const monthsText = formatAge(pet.birth_date);
  const yearsMatch = monthsText.match(/(\d+) 岁/);
  const monthMatch = monthsText.match(/^(\d+) 个月/);
  const months = yearsMatch ? Number(yearsMatch[1]) * 12 + (Number((monthsText.match(/岁 (\d+) 个月/) || [])[1] || 0)) : Number(monthMatch?.[1] || 0);
  if (pet.type === '狗') {
    if (months < 12) return '幼年期';
    if (months >= 84) return '老年期';
    return '成年期';
  }
  if (months < 12) return '幼年期';
  if (months >= 120) return '老年期';
  return '成年期';
}

module.exports = { todayDate, toDate, iso, dateOnly, addDays, sameDate, formatAge, companionshipDays, growthStage };
