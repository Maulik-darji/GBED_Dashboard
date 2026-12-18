// HD logos for the main competitors, stored in the project (src/assets/competitors).
// Where they came from (11 Dec 2026):
//   Larsen & Toubro, Afcons, Tata (group emblem used by Tata Projects): Wikimedia Commons SVGs
//   Adani: adani.com (SVG)
//   Dilip Buildcon, G R Infraprojects, KNR, H.G. Infra, Ashoka, IRB, PNC: each company's own website,
//   cropped to the logo itself. PNC's website only has a small icon, so it is low-resolution.
// Logos are the companies' trademarks, used here only to identify them.
import adani from '../assets/competitors/adani.svg'
import afcons from '../assets/competitors/afcons.svg'
import ashoka from '../assets/competitors/ashoka.png'
import dbl from '../assets/competitors/dbl.png'
import gr from '../assets/competitors/gr.png'
import hg from '../assets/competitors/hg.png'
import irb from '../assets/competitors/irb.png'
import knr from '../assets/competitors/knr.png'
import lt from '../assets/competitors/lt.svg'
import pnc from '../assets/competitors/pnc.png'
import tata from '../assets/competitors/tata.svg'

export const hdLogos = {
  'Larsen & Toubro': lt,
  'Tata Projects': tata,
  'Afcons Infrastructure': afcons,
  'Dilip Buildcon': dbl,
  'G R Infraprojects': gr,
  'PNC Infratech': pnc,
  'KNR Constructions': knr,
  'H.G. Infra Engineering': hg,
  'Ashoka Buildcon': ashoka,
  'IRB Infrastructure': irb,
  'Adani Road Transport': adani,
}
