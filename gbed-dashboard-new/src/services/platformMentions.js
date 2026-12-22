// Which platforms a message to AI Poster asks for by name, so the page can
// point out one that is not selected. Short forms and common typos count too.
// "X" alone is too common a letter ("phase X", "2x"): it needs "on X", "X post"
// or another platform next to it.
const other = '(?:linkedin|facebook|instagram|youtube)'
const names = {
  instagram: /\b(?:insta(?:gram|gam|grm)?|ig)\b/gi,
  linkedin: /\b(?:linke?d-?in|on linked in)\b/gi,
  facebook: /\b(?:face ?book|fb)\b/gi,
  x: new RegExp(`\\b(?:twitter|tweets?|x\\.com|x (?:post|thread)|(?:on|for) x(?![-.]?\\w)|${other}(?: ?[,&/+] ?| and | or )x|x(?: ?[,&/+] ?| and | or )${other})\\b`, 'gi'),
  youtube: /\b(?:you ?tube|yt)\b/gi,
}

// "not for Facebook", "without Instagram": named, but not wanted
const unwanted = /(?:\b(?:not|no|without|except|skip|remove|avoid)|n['’]t)\b[^.,;!?\n]{0,30}$/i

/** The ids of the platforms the text asks for, in the order of the buttons. */
export function mentionedPlatforms(text) {
  // A link to a page on LinkedIn is a source, not a wish; "but" starts a new thought
  const plain = text.replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(/\bbut\b/gi, '.')
  return Object.keys(names).filter((id) => [...plain.matchAll(names[id])].some((m) => !unwanted.test(plain.slice(0, m.index))))
}
