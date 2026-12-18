// Deterministic word banks + seeded generator.
// Same seed + pack -> identical word sequence on both peers (fair race, no server).

const PACKS = {
  common: [
    "the","and","for","you","that","with","have","this","from","they","will","would",
    "there","their","what","about","which","when","make","like","time","just","know",
    "take","people","into","year","your","good","some","them","other","than","then",
    "look","only","come","over","think","also","back","after","work","first","well",
    "even","want","because","these","give","most","find","tell","ask","need","feel",
    "three","state","never","become","between","high","really","something","world",
    "still","system","house","water","light","under","story","early","reason","music",
    "point","power","change","place","around","every","large","small","great","little",
    "right","study","book","word","start","night","begin","hand","group","open","close",
    "speed","quick","brown","jumps","lazy","typing","letter","screen","focus","clean",
    "space","enter","press","score","match","rival","final","round","ready","steady",
    "silver","bridge","cloud","forest","river","spark","pulse","flame","stone","trail",
    "smart","sharp","clear","swift","quiet","brave","fresh","vivid","solid","grace",
    "dream","craft","build","drive","shift","orbit","bloom","glide","chase","reach",
  ],
  code: [
    "const","let","async","await","return","import","export","class","extends","super",
    "function","default","switch","break","continue","while","catch","throw","finally",
    "object","array","string","number","boolean","symbol","promise","stream","buffer",
    "worker","socket","router","parser","schema","kernel","thread","module","bundle",
    "commit","branch","deploy","docker","server","client","packet","header","cookie",
    "filter","reduce","splice","concat","append","remove","insert","update","delete",
    "render","layout","canvas","matrix","vector","shader","sprite","shadow","border",
    "cursor","scroll","events","signal","effect","memory","binary","search","sorted",
    "hashed","cached","synced","queued","locked","parsed","merged","tested","cloned",
    "method","params","result","config","plugin","driver","engine","syntax","tokens",
  ],
  hard: [
    "labyrinth","ephemeral","synchronize","algorithm","ambiguous","paradox","velocity",
    "frequency","threshold","resilient","momentum","criterion","blueprint","precision",
    "catalyst","spectrum","sequence","symmetry","dynamic","cascade","architect","protocol",
    "telemetry","aggregate","benchmark","heuristic","immutable","recursive","parallel",
    "throughput","bandwidth","milestone","synthesis","equilibrium","perspective","intuition",
    "discipline","dexterity","eloquence","tenacity","strategy","chronicle","magnitude",
    "solstice","meridian","obsidian","harmonic","resonance","velocity","authentic",
    "gradient","horizon","infinity","kinetics","mnemonic","nocturne","odyssey","phantom",
    "quicksilver","rhapsody","solitude","tapestry","umbrella","vanguard","whisper","zenith",
  ],
};

// mulberry32 — tiny deterministic PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSeed() {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function getWordBank(pack = "common") {
  return PACKS[pack] || PACKS.common;
}

// Deterministic array of words for a given seed and pack, avoiding consecutive repeats.
export function generateWords(seed, count = 40, pack = "common") {
  const bank = getWordBank(pack);
  const rand = mulberry32(seed);
  const out = [];
  let prev = "";
  for (let i = 0; i < count; i++) {
    let word = bank[Math.floor(rand() * bank.length)];
    if (bank.length > 1 && word === prev) {
      const idx = (bank.indexOf(word) + 1 + Math.floor(rand() * (bank.length - 1))) % bank.length;
      word = bank[idx];
    }
    out.push(word);
    prev = word;
  }
  return out;
}

export function generate(seed, count = 40, pack = "common") {
  return generateWords(seed, count, pack).join(" ");
}
