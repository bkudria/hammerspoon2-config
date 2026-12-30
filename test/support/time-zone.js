"use strict"

const { TZ: usual } = process.env

// Moves the Mac to a time zone until the test ends or moves it again, as if it changed while the config runs
function inTimeZone(t, zone) {
  t.after(() => {
    if (usual === undefined) delete process.env.TZ
    else process.env.TZ = usual
  })
  process.env.TZ = zone
}

module.exports = { inTimeZone }
