/* The prepared "add an assignment" example: its steps, and how a short description is read.
   Nothing here calls an AI service. One set of steps is written in advance for a course essay. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OneStepAssignment = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';
  const STAGES = [
    ['看清要求', 'Understand the assignment'],
    ['找资料', 'Find sources'],
    ['列提纲', 'Make an outline'],
    ['写初稿', 'Write the draft'],
    ['修改提交', 'Revise and submit']
  ];
  // [stage, minutes, step, step in English, smaller start (used by "stuck"), smaller start in English]
  const STEPS = [
    [0, 15, '打开作业说明，记下论文题目、字数、引用格式和提交方式', 'Open the assignment instructions. Note the topic, word count, citation style and how to submit.', '打开作业说明，只找到写着论文题目的那一行', 'Open the instructions and find just the line with the topic.'],
    [0, 15, '从题目里选 2–3 个搜索词，如“反馈”“学习动机”', 'Pick 2–3 search words from the topic, such as “feedback” and “motivation.”', '只写下 1 个搜索词', 'Write down just 1 search word.'],
    [1, 25, '用搜索词在图书馆数据库查找，保存 5 篇相关文章', 'Search the library database with these words. Save 5 related articles.', '打开图书馆数据库，输入第一个搜索词', 'Open the library database and type your first search word.'],
    [1, 20, '读 5 篇文章的摘要，留下最有用的 3 篇', 'Read the 5 article summaries. Keep the 3 most useful articles.', '只读第 1 篇文章的摘要', 'Read only the summary of the first article.'],
    [1, 25, '读第 1 篇，记下 2–3 个能用的观点和页码', 'Read article 1. Note 2–3 useful ideas and their page numbers.', '打开第 1 篇文章，只读开头一段', 'Open article 1 and read just the first paragraph.'],
    [1, 25, '读第 2 篇，记下观点和页码', 'Read article 2. Note useful ideas and page numbers.', '打开第 2 篇文章，只读开头一段', 'Open article 2 and read just the first paragraph.'],
    [1, 25, '读第 3 篇，记下观点和页码', 'Read article 3. Note useful ideas and page numbers.', '打开第 3 篇文章，只读开头一段', 'Open article 3 and read just the first paragraph.'],
    [2, 15, '用一两句话回答论文题目，作为你的中心论点', 'Answer the topic in 1–2 sentences. This is your main argument.', '只写下半句话：“我认为……”', 'Write only the start of a sentence: “I think that…”'],
    [2, 25, '写下支持论点的 3 个理由，每个配一条资料里的证据', 'List 3 reasons for your argument. Add evidence from your articles to each one.', '先写下第 1 个理由', 'Write down just the first reason.'],
    [3, 25, '写理由 1：解释清楚并引用证据，约 350 字', 'Write about reason 1. Explain it and cite your evidence (about 350 words).', '只写理由 1 的第一句话', 'Write just the first sentence about reason 1.'],
    [3, 25, '写理由 2，约 350 字', 'Write about reason 2 the same way (about 350 words).', '只写理由 2 的第一句话', 'Write just the first sentence about reason 2.'],
    [3, 25, '写理由 3，约 350 字', 'Write about reason 3 the same way (about 350 words).', '只写理由 3 的第一句话', 'Write just the first sentence about reason 3.'],
    [3, 25, '写开头和结尾各约 200 字：开头提出题目，结尾总结你的回答', 'Write the introduction and conclusion (about 200 words each). Introduce the topic first; sum up your answer at the end.', '只写开头的第一句话', 'Write just the first sentence of the introduction.'],
    [4, 25, '通读全文，删掉跑题内容，让段落衔接顺畅', 'Read the whole draft. Cut off-topic parts and connect the paragraphs.', '只通读开头和下一段', 'Read just the introduction and the paragraph after it.'],
    [4, 25, '按第 1 步记下的要求检查字数、引用和格式，然后提交', 'Use your notes from step 1 to check word count, citations and format. Then submit.', '只检查字数这一项', 'Check just the word count.']
  ];
  // Steps counted as done for each answer to "Where are you now?"
  const DONE = { none: 0, read: 1, sources: 3, draft: 9 };
  // Already typed into the description box, so a demo can go straight on.
  const EXAMPLE = {
    zh: '1500 字教育心理学论文，11 月 3 日 23:59 截止',
    en: 'A 1500-word educational psychology essay, due Nov 3 at 23:59'
  };
  const VOICE = {
    zh: '这次要写一篇 1500 字的教育心理学课程论文，11 月 3 日 23:59 截止。',
    en: 'I need to write a 1500-word educational psychology course essay. It’s due November 3 at 23:59.'
  };
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const pad = n => String(n).padStart(2, '0');
  const supported = text => /论文|\bessay\b|\bpaper\b/i.test(text);
  function realDate(year, month, day) {
    const d = new Date(Date.UTC(year, month - 1, day, 12));
    return d.getUTCMonth() === month - 1 && d.getUTCDate() === day ? `${year}-${pad(month)}-${pad(day)}` : '';
  }
  // Reads common ways of writing a word count, due date and time. Anything else stays blank.
  function parse(input, today) {
    const text = String(input).replace(/(\d),(\d{3})/g, '$1$2');
    const out = { course: '', words: null, due: '', time: '' };
    const words = text.match(/(\d{3,5})\s*(?:个?字|-?\s*words?\b)/i) || text.match(/字数\D{0,3}(\d{3,5})/);
    if (words) out.words = Number(words[1]);
    if (/教育心理|educational psychology/i.test(text)) out.course = '教育心理学';
    const monthWord = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
    let year = null, month = null, day = null, m;
    if ((m = text.match(/(20\d\d)-(\d{1,2})-(\d{1,2})/))) [year, month, day] = [+m[1], +m[2], +m[3]];
    else if ((m = text.match(/(\d{1,2})\s*月\s*(\d{1,2})/))) [month, day] = [+m[1], +m[2]];
    else if ((m = text.match(new RegExp('\\b' + monthWord + '\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*[:：]\\d)', 'i')))) [month, day] = [MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]];
    else if ((m = text.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+' + monthWord + '\\b', 'i')))) [month, day] = [MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]];
    if (month) {
      let due = realDate(year || Number(today.slice(0, 4)), month, day);
      // A date that has already passed this year means next year's.
      if (due && !year && due < today) due = realDate(Number(today.slice(0, 4)) + 1, month, day);
      out.due = due;
    }
    const clock = text.match(/(\d{1,2})\s*[:：]\s*([0-5]\d)(?:\s*(a\.?m\.?|p\.?m\.?))?/i);
    if (clock) {
      let hour = Number(clock[1]);
      const half = clock[3]?.[0].toLowerCase();
      if (half === 'p' && hour < 12) hour += 12;
      if (half === 'a' && hour === 12) hour = 0;
      if (/(下午|晚上)\s*\d{1,2}\s*[:：]/.test(text) && hour < 12) hour += 12;
      if (hour < 24) out.time = `${pad(hour)}:${clock[2]}`;
    }
    if (out.due && !out.time) out.time = '23:59';
    return out;
  }
  const steps = () => STEPS.map(([phase, minutes, title, , small], i) => ({ id: 's' + (i + 1), key: 's' + (i + 1), title, small, minutes, phase }));
  // Answers that were skipped fall back to the defaults.
  function buildPlan(d) {
    const progress = d.progress || 'none';
    return {
      title: d.words ? `${d.words} 字课程论文` : '课程论文', course: d.course.trim().slice(0, 40), words: d.words,
      due: d.due, time: d.time || '23:59', length: d.length, rest: d.rest, difficulty: d.difficulty,
      progress, hours: d.hours, skipped: DONE[progress], steps: steps()
    };
  }
  return { STAGES, STEPS, DONE, EXAMPLE, VOICE, supported, parse, steps, buildPlan };
});
