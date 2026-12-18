// Sorts an uploaded image or video into a category and adds tags.
//
// RIGHT NOW: a simple rule-based stand-in. It reads the file name and the
// details the uploader typed (project, area, what was built, topic).
// LATER: replace `categoriseMedia` with a call to a vision AI service that
// looks at the picture itself. Keep the same return shape and nothing else changes.

export const categories = [
  { id: 'progress', name: 'Site progress', color: '#24769f', words: ['progress', 'foundation', 'slab', 'column', 'excavation', 'concrete', 'pour', 'casting', 'piling', 'milestone', 'topping'] },
  { id: 'structures', name: 'Structures', color: '#7b58b5', words: ['bridge', 'tower', 'building', 'viaduct', 'flyover', 'metro', 'tunnel', 'highway', 'road', 'dam', 'structure', 'facade'] },
  { id: 'machinery', name: 'Machinery', color: '#cb8708', words: ['crane', 'excavator', 'machine', 'machinery', 'jcb', 'truck', 'dumper', 'roller', 'mixer', 'equipment', 'plant'] },
  { id: 'safety', name: 'Safety', color: '#c43e27', words: ['safety', 'helmet', 'ppe', 'harness', 'drill', 'fire', 'hazard', 'barricade', 'toolbox'] },
  { id: 'people', name: 'People & team', color: '#2f7b53', words: ['team', 'engineer', 'worker', 'crew', 'staff', 'people', 'portrait', 'group', 'employee', 'labour'] },
  { id: 'events', name: 'Events', color: '#f58220', words: ['event', 'ceremony', 'award', 'inauguration', 'launch', 'visit', 'meeting', 'celebration', 'csr', 'plantation', 'puja'] },
  { id: 'aerial', name: 'Aerial & drone', color: '#1b8b8b', words: ['drone', 'aerial', 'birdseye', 'bird', 'top view', 'overview', 'timelapse', 'time-lapse'] },
]

export const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]))
export const OTHER = { id: 'other', name: 'Other', color: '#746a59' }
categoryById.other = OTHER

// Width/height of an image or video, to tag orientation.
function readSize(file, url) {
  return new Promise((resolve) => {
    const done = (w, h) => resolve(w && h ? { width: w, height: h } : null)
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video')
      v.preload = 'metadata'
      v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight)
      v.onerror = () => done()
      v.src = url
    } else {
      const img = new Image()
      img.onload = () => done(img.naturalWidth, img.naturalHeight)
      img.onerror = () => done()
      img.src = url
    }
  })
}

export async function categoriseMedia({ file, url, details }) {
  // The file's own name says what is in *this* picture, so it counts double.
  // The typed answers are shared by the whole batch, so they count once.
  // The project name is already its own folder, so it shouldn't decide the
  // category (a file named "crane_tower_b" in project "Tower B" is about the crane).
  const projectWords = (details.project || '').toLowerCase().split(/\s+/).filter((w) => w.length > 1)
  const own = projectWords.reduce(
    (t, w) => t.replace(new RegExp(`\\b${w.replace(/[^a-z0-9]/g, '')}\\b`, 'g'), ' '),
    file.name.replace(/[_\-.]+/g, ' ').toLowerCase(),
  )
  const shared = [details.work, details.topic, details.area].join(' ').toLowerCase()

  const scored = categories
    .map((c) => {
      const ownHits = c.words.filter((w) => own.includes(w))
      const sharedHits = c.words.filter((w) => shared.includes(w))
      return { c, hits: [...new Set([...ownHits, ...sharedHits])], score: ownHits.length * 2 + sharedHits.length }
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)

  const best = scored[0]?.c || OTHER
  const size = await readSize(file, url)

  const tags = new Set([
    ...scored.flatMap((x) => x.hits).slice(0, 6),
    file.type.startsWith('video/') ? 'video' : 'photo',
  ])
  if (size) tags.add(size.width >= size.height ? 'landscape' : 'portrait')

  return {
    category: best.id,
    tags: [...tags],
    confidence: scored.length ? Math.min(0.5 + scored[0].score * 0.1, 0.95) : 0.3,
    size,
  }
}
