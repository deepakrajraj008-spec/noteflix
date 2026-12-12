// Auto-sorts a file into category / year / subject / unit / exam-year / session
// from its folder path + file name, e.g. "pyq/1st-year/Math-1/2022-odd.pdf"
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (p) => new RegExp(`(^|[^a-z0-9])${p}([^a-z0-9]|$)`);
const subjRe = s => word(s.toLowerCase().trim().split(/[\s-]+/).map(esc).join("[\\s_-]*"));

export function parse(path, C) {
  const s = path.toLowerCase();
  const r = { category: "", year: "", subject: "", unit: "", examYear: "", session: "" };

  let best = 1e9;                                   // category = earliest keyword in the path
  for (const c of C.categories) for (const k of c.keys || [c.id]) {
    const i = s.indexOf(k.toLowerCase()); if (i >= 0 && i < best) { best = i; r.category = c.id; }
  }
  const ord = { first: 1, second: 2, third: 3, fourth: 4 };
  let n = (s.match(/([1-4])(?:st|nd|rd|th)?[\s_-]*(?:year|yr)/) || s.match(/(?:year|yr)[\s_-]*([1-4])/) || [])[1]
       || ord[(s.match(/(first|second|third|fourth)[\s_-]*year/) || [])[1]];
  if (n) r.year = Object.keys(C.years).find(k => k.startsWith(n)) || "";

  const pools = r.year ? [C.years[r.year], Object.values(C.years).flat()] : [Object.values(C.years).flat()];
  for (const pool of pools) {                       // longest subject name wins (Electrical-II over Electrical)
    const hit = [...pool].sort((a, b) => b.length - a.length).find(x => subjRe(x).test(s));
    if (hit) { r.subject = hit; break; }
  }
  if (r.subject && !r.year) r.year = Object.keys(C.years).find(y => C.years[y].includes(r.subject)) || "";

  const u = s.match(/unit[\s_-]*(\d)/) || s.match(/(?:^|[^a-z0-9])u[\s_-]?(\d)(?![a-z0-9])/);
  if (u) r.unit = "Unit-" + u[1];
  r.examYear = (s.match(/(?<!\d)(20\d\d)(?!\d)/) || [])[1] || "";
  r.session = (s.match(/(?<![a-z])(odd|even)(?![a-z])/) || [])[1] || "";
  return r;
}
