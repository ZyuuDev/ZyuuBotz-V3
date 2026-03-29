const delay = (time) => new Promise((res) => setTimeout(res, time))
import { emoji_role, playerOnGame, playerOnRoom, playerExit, dataPlayer, getPlayerById2, roleGenerator, addTimer, startGame, vote, clearAllVote, run, run_vote, run_malam, run_pagi } from "../../lib/werewolf.js"
import fs from "fs"

let handler = async (m, { conn, usedPrefix, args }) => {
  let { sender, chat } = m
  conn.werewolf = conn.werewolf ? conn.werewolf : {}
  let ww = conn.werewolf
  let value = args[0]
  let target = args[1]

  // [ Membuat Room ]
  if (value === "create") {
    if (chat in ww) return m.reply("Group masih dalam sesi permainan")
    if (playerOnGame(sender, ww) === true) return m.reply("Kamu masih dalam sesi game")
    ww[chat] = {
      room: chat,
      owner: sender,
      status: false,
      iswin: null,
      cooldown: null,
      day: 0,
      time: "malem",
      player: [],
      dead: [],
      voting: false,
      seer: false,
      guardian: [],
    }
    await conn.textList(
      m.chat,
      "🐺 *Room Werewolf berhasil dibuat!*\n\nSilakan bergabung ke dalam sesi permainan.",
      fs.readFileSync("./media/malam.jpg"),
      [
        [`${usedPrefix}ww join`, "1", "🙋‍♂️ Join Room\nGabung ke sesi permainan"],
        [`${usedPrefix}ww delete`, "2", "🏳️ Delete Room\nHapus sesi permainan"]
      ],
      m
    )

    // [ Join sesi permainan ]
  } else if (value === "join") {
    if (!ww[chat]) return m.reply("Belum ada sesi permainan")
    if (ww[chat].status === true) return m.reply("Sesi permainan sudah dimulai")
    if (ww[chat].player.length > 16) return m.reply("Maaf jumlah player telah penuh")
    if (playerOnRoom(sender, chat, ww) === true) return m.reply("Kamu sudah join dalam room ini")
    if (playerOnGame(sender, ww) === true) return m.reply("Kamu masih dalam sesi game")
    let data = {
      id: sender,
      number: ww[chat].player.length + 1,
      sesi: chat,
      status: false,
      role: false,
      effect: [],
      vote: 0,
      isdead: false,
      isvote: false,
    }
    ww[chat].player.push(data)
    let player = []
    let text = `\n*⌂ W E R E W O L F - P L A Y E R*\n\n`
    for (let i = 0; i < ww[chat].player.length; i++) {
      text += `${ww[chat].player[i].number}) ${await conn.tagUser(ww[chat].player[i].id)}\n`
      player.push(ww[chat].player[i].id)
    }
    text += "\nJumlah player minimal adalah 5 dan maximal 15"
    text += "\n\n_Silahkan Chat Bot terlebih dahulu sebelum memainkan game ini untuk menghindari spam!_"
    const listOpt = [
        [`${usedPrefix}ww join`, "1", "🙋‍♂️ Join Room\nGabung ke sesi permainan"],
        [`${usedPrefix}ww start`, "2", "▶️ Start Game\nMulai permainan"],
        [`${usedPrefix}ww exit`, "3", "🏃 Exit Room\nKeluar dari sesi"],
        [`${usedPrefix}ww delete`, "4", "🏳️ Delete Room\nHapus sesi permainan"]
    ]
    await conn.textList(m.chat, text.trim(), fs.readFileSync("./media/malam.jpg"), listOpt, m, { mentions: player })

    // [ Game Play ]
  } else if (value === "start") {
    if (!ww[chat]) return m.reply("Belum ada sesi permainan")
    if (ww[chat].player.length === 0) return m.reply("Room belum memiliki player")
    if (ww[chat].player.length < 5) return m.reply("Maaf jumlah player belum memenuhi syarat")
    if (playerOnRoom(sender, chat, ww) === false) return m.reply("Kamu belum join dalam room ini")
    if (ww[chat].cooldown > 0) {
      if (ww[chat].time === "voting") {
        clearAllVote(chat, ww)
        addTimer(chat, ww)
        return await run_vote(conn, chat, ww)
      } else if (ww[chat].time === "malem") {
        clearAllVote(chat, ww)
        addTimer(chat, ww)
        return await run_malam(conn, chat, ww)
      } else if (ww[chat].time === "pagi") {
        clearAllVote(chat, ww)
        addTimer(chat, ww)
        return await run_pagi(conn, chat, ww)
      }
    }
    if (ww[chat].status === true) return m.reply("Sesi permainan telah dimulai")
    if (ww[chat].owner !== sender) return m.reply(`Hanya @${ww[chat].owner.split("@")[0]} yang dapat memulai permainan`, null, { mentions: [ww[chat].owner] })
    roleGenerator(chat, ww)
    addTimer(chat, ww)
    startGame(chat, ww)
    await conn.adReply(m.chat, "*⌂ W E R E W O L F - G A M E*\n\nGame telah dimulai, para player akan memerankan perannya masing masing, silahkan cek chat pribadi untuk melihat role kalian. Berhati-hatilah para warga, mungkin malam ini adalah malah terakhir untukmu", "W E R E - W O L F", "", fs.readFileSync("./media/malam.jpg"), null, m)
    const fakeM = (jid) => ({ sender: jid, chat: jid })
    for (const p of ww[chat].player) {
      if (p.isdead) {
        await delay(1500)
        continue
      }
      const othersAlive = ww[chat].player.filter((x) => !x.isdead && x.id !== p.id)
      const allAlive = ww[chat].player.filter((x) => !x.isdead)
      const name = await conn.getName(p.id)

      if (p.role === "werewolf") {
        const list = othersAlive.map((x) => [`.wwpc kill ${x.number}`, x.number.toString(), `Player ${x.number}${x.role === "werewolf" || x.role === "sorcerer" ? ` [${x.role}]` : ""}`])
        await conn.textList(p.id, `🐺 *Hai ${name}!*\n\nKamu telah dipilih sebagai *Werewolf* ${emoji_role("werewolf")}. Pilih siapa yang ingin kamu makan malam ini!`, false, list, fakeM(p.id))
      } else if (p.role === "warga") {
        const list = allAlive.map((x) => [`.wwpc info ${x.number}`, x.number.toString(), `Player ${x.number}`])
        await conn.textList(p.id, `👱 *Hai ${name}!*\n\nPeran kamu adalah *Warga Desa* ${emoji_role("warga")}. Tetap waspada, mungkin *Werewolf* akan memakanmu malam ini!`, false, list, fakeM(p.id))
      } else if (p.role === "seer") {
        const list = othersAlive.map((x) => [`.wwpc dreamy ${x.number}`, x.number.toString(), `Player ${x.number}`])
        await conn.textList(p.id, `👳 *Hai ${name}!*\n\nKamu adalah *Penerawang* ${emoji_role("seer")}. Gunakan kemampuanmu untuk melihat peran orang lain!`, false, list, fakeM(p.id))
      } else if (p.role === "guardian") {
        const list = othersAlive.map((x) => [`.wwpc deff ${x.number}`, x.number.toString(), `Player ${x.number}`])
        await conn.textList(p.id, `👼 *Hai ${name}!*\n\nKamu adalah *Guardian Angel* ${emoji_role("guardian")}. Pilih siapa yang ingin kamu lindungi malam ini!`, false, list, fakeM(p.id))
      } else if (p.role === "sorcerer") {
        const list = othersAlive.map((x) => [`.wwpc sorcerer ${x.number}`, x.number.toString(), `Player ${x.number}${x.role === "werewolf" || x.role === "sorcerer" ? ` [${x.role}]` : ""}`])
        await conn.textList(p.id, `🔮 *Hai ${name}!*\n\nKamu adalah *Penyihir* ${emoji_role("sorcerer")}. Pilih siapa yang ingin kamu buka identitasnya!`, false, list, fakeM(p.id))
      }
      await delay(1500)
    }
    await run(conn, chat, ww)
  } else if (value === "vote") {
    if (!ww[chat]) return m.reply("Belum ada sesi permainan")
    if (ww[chat].status === false) return m.reply("Sesi permainan belum dimulai")
    if (ww[chat].time !== "voting") return m.reply("Sesi voting belum dimulai")
    if (playerOnRoom(sender, chat, ww) === false) return m.reply("Kamu bukan player")
    if (dataPlayer(sender, ww).isdead === true) return m.reply("Kamu sudah mati")
    if (!target) {
      const aliveList = ww[chat].player.filter((p) => !p.isdead).map((p) => [`.ww vote ${p.number}`, p.number.toString(), `Player ${p.number}`])
      return await conn.textList(m.chat, "🗳️ *Pilih player yang ingin kamu vote:*", false, aliveList, m)
    }
    if (isNaN(target)) return m.reply("Gunakan hanya nomor")
    const targetNum = parseInt(target)
    if (targetNum < 1 || targetNum > ww[chat].player.length) return m.reply("Nomor player tidak valid")
    if (dataPlayer(sender, ww).isvote === true) return m.reply("Kamu sudah melakukan voting")
    const byId = getPlayerById2(sender, targetNum, ww)
    if (!byId) return m.reply("Player tidak terdaftar!")
    if (byId.db.isdead === true) return m.reply("Player sudah mati")
    vote(chat, targetNum, sender, ww)
    return m.reply("✅ Vote")
  } else if (value == "exit") {
    if (!ww[chat]) return m.reply("Tidak ada sesi permainan")
    if (playerOnRoom(sender, chat, ww) === false) return m.reply("Kamu tidak dalam sesi permainan")
    if (ww[chat].status === true) return m.reply("Permainan sudah dimulai, kamu tidak bisa keluar")
    playerExit(chat, sender, ww)
    const listOpt = [
        [`${usedPrefix}ww join`, "1", "🙋‍♂️ Join Room\nGabung ke sesi permainan"],
        [`${usedPrefix}ww start`, "2", "▶️ Start Game\nMulai permainan"],
        [`${usedPrefix}ww delete`, "3", "🏳️ Delete Room\nHapus sesi permainan"]
    ]
    await conn.textList(m.chat, `@${sender.split("@")[0]} Keluar dari permainan`, false, listOpt, m, { mentions: [sender] })
  } else if (value === "delete") {
    if (!ww[chat]) return m.reply("Tidak ada sesi permainan")
    if (ww[chat].owner !== sender) return m.reply(`Hanya @${ww[chat].owner.split("@")[0]} yang dapat menghapus sesi permainan ini`)
    m.reply("Sesi permainan berhasil dihapus").then(() => {
      delete ww[chat]
    })
  } else if (value === "player") {
    if (!ww[chat]) return m.reply("Tidak ada sesi permainan")
    if (playerOnRoom(sender, chat, ww) === false) return m.reply("Kamu tidak dalam sesi permainan")
    if (ww[chat].player.length === 0) return m.reply("Sesi permainan belum memiliki player")
    let text = "\n*⌂ W E R E W O L F - G A M E*\n\nLIST PLAYER:\n"
    for (let i = 0; i < ww[chat].player.length; i++) {
      text += `(${ww[chat].player[i].number}) @${ww[chat].player[i].id.split("@")[0]} ${ww[chat].player[i].isdead === true ? `☠️ ${ww[chat].player[i].role}` : ""}\n`
    }
    const listOpt = [
        [`${usedPrefix}ww join`, "1", "🙋‍♂️ Join Room\nGabung ke sesi permainan"],
        [`${usedPrefix}ww start`, "2", "▶️ Start Game\nMulai permainan"],
        [`${usedPrefix}ww exit`, "3", "🏃 Exit Room\nKeluar dari sesi"]
    ]
    await conn.textList(m.chat, text, fs.readFileSync("./media/malam.jpg"), listOpt, m, { mentions: ww[chat].player.map(p => p.id) })
  } else {
    let caption = `*⌂ W E R E W O L F - G A M E*\n\nPermainan Sosial Yang Berlangsung Dalam Beberapa Putaran/ronde. Para Pemain Dituntut Untuk Mencari Seorang Penjahat Yang Ada Dipermainan. Para Pemain Diberi Waktu, Peran, Serta Kemampuannya Masing-masing Untuk Bermain Permainan Ini.\n\n_Permainan ini dapat dimainkan oleh 5 sampai 15 orang._\n\n`
    const list = []
    let idx = 1
    
    if (!ww[chat]) {
      caption += "💡 *Status:* Belum ada sesi permainan."
      list.push([`${usedPrefix}ww create`, String(idx++), "➕ Create Room\nBuat sesi permainan baru"])
    } else if (ww[chat].status === false) {
      caption += `💡 *Status:* Menunggu player... (${ww[chat].player.length} bergabung)`
      list.push([`${usedPrefix}ww join`, String(idx++), "🙋‍♂️ Join Room\nGabung ke sesi permainan"])
      list.push([`${usedPrefix}ww start`, String(idx++), "▶️ Start Game\nMulai permainan (min 5 player)"])
      list.push([`${usedPrefix}ww player`, String(idx++), "📋 List Player\nLihat daftar player saat ini"])
      list.push([`${usedPrefix}ww exit`, String(idx++), "🏃 Exit Room\nKeluar dari room"])
      list.push([`${usedPrefix}ww delete`, String(idx++), "🏳️ Delete Room\nHapus sesi permainan"])
    } else if (ww[chat].status === true) {
      caption += `💡 *Status:* Permainan sedang berlangsung (Fase ${ww[chat].time})`
      list.push([`${usedPrefix}ww player`, String(idx++), "📋 List Player\nLihat daftar player saat ini"])
      if (ww[chat].time === "voting") list.push([`${usedPrefix}ww vote`, String(idx++), "🗳️ Vote Player\nVote pemain saat fase voting"])
      list.push([`${usedPrefix}ww delete`, String(idx++), "🏳️ Delete Room\nHentikan permainan dan hapus sesi"])
    }

    await conn.textList(m.chat, caption, fs.readFileSync("./media/malam.jpg"), list, m)
  }
}
handler.help = ["werewolf"]
handler.tags = ["game"]
handler.command = /^(werewolf|ww)$/i
handler.group = true
handler.game = true
export default handler
