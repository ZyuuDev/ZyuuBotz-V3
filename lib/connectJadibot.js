import chalk from "chalk"
import { makeChild, stopChild } from "./path/to/jadibot.js" // Adjust path

async function connectJadibot() {
  try {
    // Ensure database is loaded
    if (global.db?.data == null) {
      await global.loadDatabase()
    }

    // Safe database initialization
    if (!global.db?.data?.bots) {
      console.log(chalk.yellow("⚠️ Database bots tidak tersedia, skip reconnect jadibot"))
      return
    }

    const bot = global.db.data.bots
    if (!bot.jadibot) bot.jadibot = {}

    const jadibot = bot.jadibot
    const now = Date.now()

    // Get all active bots
    const activeBots = Object.keys(jadibot).filter((id) => {
      const botData = jadibot[id]

      // Skip if not marked as active
      if (!botData?.aktif) return false

      // Check if expired
      const expiredAt = botData.expiredAt || 0
      if (expiredAt && expiredAt <= now) {
        console.log(chalk.yellow(`⏰ Jadibot ${id} sudah expired, akan dihapus`))
        // Will be handled in loop
        return true // Include for cleanup
      }

      return true
    })

    if (!activeBots || activeBots.length === 0) {
      console.log(chalk.cyan("ℹ️ Tidak ada jadibot aktif untuk disambungkan"))
      return
    }

    console.log(chalk.cyan(`\n🔄 Menyambungkan ${activeBots.length} jadibot...\n`))

    let successCount = 0
    let failedCount = 0
    let expiredCount = 0

    for (const id of activeBots) {
      try {
        const botData = jadibot[id]

        // Double check expiry
        const expiredAt = botData.expiredAt || 0
        if (expiredAt && expiredAt <= now) {
          console.log(chalk.red(`❌ [${id}] Masa aktif telah berakhir`))
          await stopChild(id, "expired")
          expiredCount++
          continue
        }

        console.log(chalk.blue(`⏳ [${id}] Membuka koneksi...`))

        const child = await makeChild(id)

        // Check if connection successful
        if (!child?.__already && !child?.user?.id) {
          console.log(chalk.red(`❌ [${id}] Gagal tersambung, sesi tidak valid`))

          // Mark as inactive but don't delete
          botData.aktif = false
          botData.lastFailedAt = now

          failedCount++
          continue
        }

        // Success - update database
        botData.aktif = true
        botData.lastConnectedAt = now
        botData.connectedSince = now

        // Notify owner
        try {
          const ownerJid = botData.owner + "@s.whatsapp.net"
          await global.conn?.sendMessage(ownerJid, {
            text: `✅ *Jadibot Tersambung*\n\n🤖 Bot ID: ${child.user?.id}\n📅 Expired: ${expiredAt ? new Date(expiredAt).toLocaleString("id-ID") : "∞"}\n\n_Bot siap digunakan_`,
          })
        } catch (notifError) {
          console.log(chalk.yellow(`⚠️ [${id}] Gagal kirim notifikasi ke owner: ${notifError.message}`))
        }

        console.log(chalk.green(`✅ [${id}] Tersambung sebagai ${child.user?.id}`))
        successCount++

        // Add small delay between connections
        await new Promise((resolve) => setTimeout(resolve, 1000))
      } catch (error) {
        console.error(chalk.red(`❌ [${id}] Error: ${error.message}`))

        // Mark as inactive on error
        if (jadibot[id]) {
          jadibot[id].aktif = false
          jadibot[id].lastErrorAt = now
          jadibot[id].lastError = error.message
        }

        failedCount++
      }
    }

    // Summary
    console.log(chalk.cyan("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━"))
    console.log(chalk.cyan("📊 Ringkasan Koneksi Jadibot:"))
    console.log(chalk.green(`✅ Berhasil: ${successCount}`))
    console.log(chalk.red(`❌ Gagal: ${failedCount}`))
    console.log(chalk.yellow(`⏰ Expired: ${expiredCount}`))
    console.log(chalk.cyan("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"))
  } catch (error) {
    console.error(chalk.red("❌ Error pada connectJadibot:"), error)
  }
}

export { connectJadibot }
