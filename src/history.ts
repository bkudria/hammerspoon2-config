import type { Clip } from "./clips"
import { decrypt, encrypt, keyPair, openSession, type RandomBytes, startSession, toHex } from "./vault"

declare const require: (path: string) => unknown

const { DatabaseSync: Database } = require("node:sqlite") as { DatabaseSync: typeof DatabaseSync }

// The clips copied so far, in a file that takes the private key to read. Only the number of clips, their sizes and
// how they fall into sessions can be told without it.
export interface History {
  // What the private key is kept under
  keyName: string
  // False for blank text, which is not recorded
  record(clip: Clip): boolean
  read(privateKey: Uint8Array): { clips: Clip[]; unreadable: number }
  close(): void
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
  let session: number | bigint | null = null
  let place = 0

  return {
    keyName: toHex(publicKey),

    record(clip) {
      if (clip.text.trim() === "") return false
      session ??= addSession.run(sealedKey).lastInsertRowid
      const box = encrypt(key, place, JSON.stringify(clip))
      addClip.run(session, place, box)
      place += 1
      return true
    },

    read(privateKey) {
      const keys = new Map<number, Uint8Array | null>()
      for (const { id, sealed_key } of database.prepare("select id, sealed_key from sessions").all()) {
        keys.set(id, openSession(sealed_key, privateKey))
      }

      const clips: Clip[] = []
      let unreadable = 0
      for (const { session, place, box } of database.prepare("select * from clips order by session, place").iterate()) {
        const sessionKey = keys.get(session)
        const json = sessionKey ? decrypt(sessionKey, place, box) : null
        if (json === null) unreadable += 1
        else clips.push(JSON.parse(json))
      }
      return { clips, unreadable }
    },

    close() {
      database.close()
    },
  }
}
