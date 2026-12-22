// A draft in AI Poster has its own text for each platform it was written for:
//   { text, channels, versions: { <channel>: text }, medias: { <channel>: { type, idea } } }
// `text` stands in for a platform without a version: posts written by hand, and
// ones from before there were versions (those may have no `channels` either).

/** The draft's text for one platform. */
export const textFor = (draft, id) => draft?.versions?.[id] ?? draft?.text ?? ''

/** The draft with another text for one platform; the others keep theirs. */
export const withText = (draft, id, text) => ({ ...draft, versions: { ...draft.versions, [id]: text } })

/**
 * How it is saved: `text` is LinkedIn's (the one this site publishes itself), or
 * else the first platform's; `versions` has the platforms whose text differs.
 */
export function packDraft(draft, picked) {
  const text = textFor(draft, picked.includes('linkedin') ? 'linkedin' : picked[0])
  return { text, channels: picked, versions: Object.fromEntries(picked.map((c) => [c, textFor(draft, c)]).filter(([, t]) => t !== text)) }
}

// YouTube's title goes on the first line, where the preview shows it
const written = (id, { text, title }) => (id === 'youtube' && title && !text.startsWith(title) ? `${title}\n\n${text}` : text)

/**
 * The AI's answer as a draft for `targets`. A platform it left empty keeps what
 * it had in `before` ({ <channel>: text }), or is left out when it had nothing.
 */
export function draftFrom(result, targets, before = {}, medias = {}) {
  const versions = {}
  const ideas = {}
  for (const id of targets) {
    const now = result.drafts?.[id]
    const text = now?.text ? written(id, now) : before[id]
    if (!text) continue
    versions[id] = text
    const media = (now?.text && now.media) || medias[id]
    if (media) ideas[id] = media
  }
  const made = Object.keys(versions)
  return { text: versions.linkedin ?? versions[made[0]] ?? '', channels: made, versions, medias: ideas }
}
