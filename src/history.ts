import type { Clip, Rich } from "./clips"
import { decrypt, encrypt, keyPair, openSession, type RandomBytes, startSession, toHex } from "./vault"

declare const require: (path: string) => unknown

const { DatabaseSync: Database } = require("node:sqlite") as { DatabaseSync: typeof DatabaseSync }

// The clips copied so far, in a file that takes the private key to read. Only the number of clips, their sizes and
// how they fall into sessions can be told without it.
export interface History {
  // What the private key is kept under
  keyName: string
  // The clip as it was recorded, or null for blank text, which is not. A clip that has formatting in the history
  // already keeps it.
  record(clip: Clip, rich?: Rich): Clip | null
  read(privateKey: Uint8Array): Reading
  stats(): Stats
  close(): void
}

export interface Reading {
  clips: Clip[]
  unreadable: number
  // A clip's formatting, which is only decrypted when it is asked for. Null when it has none, or can't be read.
  richOf: (clip: Clip) => Rich | null
}

// What can be told without the private key. A text copied more than once is counted each time.
interface Stats {
  clips: number
  formatted: number
  sessions: number
  bytes: number
}

export function statsText({ clips, formatted, sessions, bytes }: Stats): string {
  const count = (value: number): string => value.toLocaleString("en-US")
  const size = bytes < 1_000_000 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`
  return `${count(clips)} clips, ${count(formatted)} with formatting, from ${count(sessions)} sessions, in ${size}`
}

// How many random bytes opening a history can take: a private key, a session's key, and the key that seals it
export const randomBytesToOpen = 96

const schema = `
  create table if not exists vault(public_key blob not null);
  create table if not exists sessions(id integer primary key, sealed_key blob not null);
  create table if not exists clips(
    session integer not null references sessions(id),
    place integer not null,
    box blob not null,
    primary key (session, place)
  );
  create table if not exists rich(
    session integer not null references sessions(id),
    place integer not null,
    box blob not null,
    primary key (session, place)
  );
`

// The history's public key. A new history gets a key pair, and is not marked as having one until the private key is
// kept, since clips recorded without it could never be read.
function publicKeyOf(
  database: DatabaseSync,
  random: RandomBytes,
  keepPrivateKey: (name: string, key: Uint8Array) => void,
): Uint8Array {
  const saved = database.prepare("select public_key from vault").get()
  if (saved) return saved.public_key

  const { publicKey, privateKey } = keyPair(random)
  keepPrivateKey(toHex(publicKey), privateKey)
  database.prepare("insert into vault values (?)").run(publicKey)
  return publicKey
}

// Each session's key, or null for one that the private key doesn't open
function sessionKeys(database: DatabaseSync, privateKey: Uint8Array): Map<number, Uint8Array | null> {
  const sessions = database.prepare("select id, sealed_key from sessions").all()
  return new Map(sessions.map(({ id, sealed_key }) => [id, openSession(sealed_key, privateKey)]))
}

function readClips(
  database: DatabaseSync,
  keys: Map<number, Uint8Array | null>,
): Pick<Reading, "clips" | "unreadable"> {
  const clips: Clip[] = []
  let unreadable = 0
  for (const row of database.prepare("select * from clips order by session, place").iterate()) {
    const key = keys.get(row.session)
    const json = key ? decrypt(key, row.place, row.box) : null
    if (json === null) unreadable += 1
    else clips.push(JSON.parse(json))
  }
  return { clips, unreadable }
}

const statsQuery = `
  select
    (select count(*) from clips) as clips,
    (select count(*) from rich) as formatted,
    (select count(*) from sessions) as sessions,
    (select page_count * page_size from pragma_page_count, pragma_page_size) as bytes
`

export function openHistory(
  path: string,
  random: RandomBytes,
  keepPrivateKey: (name: string, key: Uint8Array) => void,
): History {
  const database = new Database(path)
  database.exec(schema)
  const publicKey = publicKeyOf(database, random, keepPrivateKey)
  const { key, sealedKey } = startSession(publicKey, random)

  const addSession = database.prepare("insert into sessions(sealed_key) values (?)")
  const addClip = database.prepare("insert into clips values (?, ?, ?)")
  const addRich = database.prepare("insert into rich values (?, ?, ?)")
  const findRich = database.prepare("select box from rich where session = ? and place = ?")
  let session: number | null = null
  let nextPlace = 0

  // Clips and their formatting share one count of places, since a place must not be used twice with the same key
  const store = (statement: StatementSync, value: unknown): { session: number; place: number } => {
    session ??= Number(addSession.run(sealedKey).lastInsertRowid)
    const place = nextPlace
    nextPlace += 1
    statement.run(session, place, encrypt(key, place, JSON.stringify(value)))
    return { session, place }
  }

  return {
    keyName: toHex(publicKey),

    record(clip, rich) {
      if (clip.text.trim() === "") return null
      const recorded = rich ? { ...clip, rich: store(addRich, rich) } : clip
      store(addClip, recorded)
      return recorded
    },

    read(privateKey) {
      const keys = sessionKeys(database, privateKey)
      const richOf = ({ rich }: Clip): Rich | null => {
        if (!rich) return null
        const richKey = rich.session === session ? key : keys.get(rich.session)
        const row = findRich.get(rich.session, rich.place)
        const json = richKey && row ? decrypt(richKey, rich.place, row.box) : null
        return json === null ? null : JSON.parse(json)
      }
      return { ...readClips(database, keys), richOf }
    },

    stats() {
      return database.prepare(statsQuery).get()
    },

    close() {
      database.close()
    },
  }
}
