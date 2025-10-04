export async function before(m, { conn }) {
  conn.ev.on("call", async (call) => {
    if (call[0].status == "offer" && global.db.data.settings[conn.user.jid].anticall) await conn.rejectCall(call[0].id, call[0].from)
  })
  return !0
}
