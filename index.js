const express = require("express");
const app = express();
app.get("/", (req, res) => res.send("Bot Running (Render)"));
app.listen(process.env.PORT || 3000);

//--------------------------------------------------
// ANTI-SLEEP SERVER (Replit) — optional
//--------------------------------------------------
const express = require("express");
const app = express();
app.get("/", (req, res) => res.send("Bot aktif"));
app.listen(3000, () => console.log("Keep-alive server aktif"));

//--------------------------------------------------
// MODULES
//--------------------------------------------------
const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
} = require("discord.js");

const cron = require("node-cron");
const XLSX = require("xlsx");
const fs = require("fs");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
    ],
});

//--------------------------------------------------
// LOGGING SYSTEM
//--------------------------------------------------
function writeLog(text) {
    const timestamp = new Date().toLocaleString("id-ID");
    fs.appendFileSync("bot.log", `[${timestamp}] ${text}\n`);
}

//--------------------------------------------------
// SINGLE-SERVER PATTERN STORAGE
//--------------------------------------------------
function loadPattern() {
    if (!fs.existsSync("pattern.json")) return null;
    return JSON.parse(fs.readFileSync("pattern.json", "utf8"));
}

function savePattern(patternNumber) {
    const now = new Date();
    const data = {
        month: now.getMonth() + 1,
        year: now.getFullYear(),
        activePattern: patternNumber,
    };

    fs.writeFileSync("pattern.json", JSON.stringify(data, null, 2));
    writeLog(`Pattern disimpan → Pattern ${patternNumber}`);
    return data;
}

function randomPattern() {
    return Math.floor(Math.random() * 3) + 1;
}

//--------------------------------------------------
// RAM CACHE EXCEL
//--------------------------------------------------
let patternCache = {};

function cacheAllPatterns() {
    writeLog("INFO: Loading Excel ke RAM...");
    const workbook = XLSX.readFile("luckyzone.xlsx");
    for (let i = 1; i <= 3; i++) {
        patternCache[i] = XLSX.utils.sheet_to_json(
            workbook.Sheets[`Sheet${i}`],
        );
    }
    writeLog("INFO: Semua pattern tersimpan di RAM.");
}

cacheAllPatterns();

//--------------------------------------------------
// GET DAILY DATA
//--------------------------------------------------
function getLuckyZone(patternNum, date) {
    return patternCache[patternNum].find(
        (r) => Number(r["Monthly Date"]) === date,
    );
}

//--------------------------------------------------
// PREVIEW RANGE
//--------------------------------------------------
function generateRangePreview(patternNum, startDay, endDay) {
    let text = "";
    const data = patternCache[patternNum];

    for (let day = startDay; day <= endDay; day++) {
        const row = data.find((r) => Number(r["Monthly Date"]) === day);
        text += !row
            ? `${day}: -\n`
            : `${day}: ${row["Lucky Zone 1 Map"]} / ${row["Lucky Zone 2 Map"]}\n`;
    }

    return text;
}

//--------------------------------------------------
// BOT READY
//--------------------------------------------------
client.on("ready", () => {
    writeLog(`Bot Online sebagai ${client.user.tag}`);
    console.log(`Bot online sebagai ${client.user.tag}`);

    //--------------------------------------------------
    // CRON RESET BULANAN
    //--------------------------------------------------
    cron.schedule(
        "0 8 1 * *",
        () => {
            const newPattern = randomPattern();
            savePattern(newPattern);

            const ch = client.channels.cache.get(process.env.CHANNEL_ID);
            if (ch) {
                ch.send(
                    `🔄 **RESET PATTERN BULANAN**\nPattern sekarang: **Pattern ${newPattern}**`,
                );
            }
        },
        { timezone: "Asia/Jakarta" },
    );

    //--------------------------------------------------
    // CRON NOTIF HARIAN
    //--------------------------------------------------
    cron.schedule(
        "0 8 * * *",
        () => {
            let data = loadPattern();
            if (!data) data = savePattern(randomPattern());

            const today = new Date().getDate();
            const row = getLuckyZone(data.activePattern, today);

            const ch = client.channels.cache.get(process.env.CHANNEL_ID);
            if (ch && row) {
                ch.send(
                    `📅 **Lucky Zone Hari Ini — Tanggal ${today} (Pattern ${data.activePattern})**\n\n` +
                        `🏕 ${row["Lucky Zone 1 Map"]}\n` +
                        `🏜 ${row["Lucky Zone 2 Map"]}`,
                );
            }
        },
        { timezone: "Asia/Jakarta" },
    );
});

//--------------------------------------------------
// ANTI CRASH
//--------------------------------------------------
process.on("unhandledRejection", (err) => writeLog("ERROR: " + err));
process.on("uncaughtException", (err) => writeLog("ERROR: " + err));

//--------------------------------------------------
// USER MEMORY
//--------------------------------------------------
let userSelections = {};

//--------------------------------------------------
// COMMAND HANDLER: LUCKY ZONE COMMANDS
//--------------------------------------------------
client.on("messageCreate", async (msg) => {
    if (msg.author.bot) return;
    const text = msg.content.toLowerCase();
    const allowedRole = "Vice Guild Master";

    // ------------------------------------------------
    // !lz — Hari ini
    // ------------------------------------------------
    if (text === "!lz") {
        let data = loadPattern();
        if (!data) data = savePattern(randomPattern());

        const today = new Date().getDate();
        const row = getLuckyZone(data.activePattern, today);

        if (!row)
            return msg.reply("❌ Data Lucky Zone hari ini tidak ditemukan.");

        return msg.reply(
            `📅 **Lucky Zone Hari Ini — Tanggal ${today} (Pattern ${data.activePattern})**\n\n` +
                `🏕 ${row["Lucky Zone 1 Map"]}\n` +
                `🏜 ${row["Lucky Zone 2 Map"]}`,
        );
    }

    // ------------------------------------------------
    // !lz besok
    // ------------------------------------------------
    if (text === "!lz besok") {
        let data = loadPattern();
        if (!data) data = savePattern(randomPattern());

        const now = new Date();
        const tomorrow = now.getDate() + 1;
        const row = getLuckyZone(data.activePattern, tomorrow);

        if (!row)
            return msg.reply("❌ Data Lucky Zone untuk besok tidak ditemukan.");

        return msg.reply(
            `📅 **Lucky Zone Besok — Tanggal ${tomorrow} (Pattern ${data.activePattern})**\n\n` +
                `🏕 ${row["Lucky Zone 1 Map"]}\n` +
                `🏜 ${row["Lucky Zone 2 Map"]}`,
        );
    }

    // ------------------------------------------------
    // !lz tanggal <number>
    // ------------------------------------------------
    if (text.startsWith("!lz tanggal")) {
        const parts = text.split(" ");
        const day = Number(parts[2]);

        if (!day || day < 1 || day > 31)
            return msg.reply("❌ Format salah. Contoh: `!lz tanggal 18`");

        let data = loadPattern();
        if (!data) data = savePattern(randomPattern());

        const row = getLuckyZone(data.activePattern, day);

        if (!row)
            return msg.reply(
                `❌ Data Lucky Zone tanggal ${day} tidak ditemukan.`,
            );

        return msg.reply(
            `📅 **Lucky Zone Tanggal ${day} (Pattern ${data.activePattern})**\n\n` +
                `🏕 ${row["Lucky Zone 1 Map"]}\n` +
                `🏜 ${row["Lucky Zone 2 Map"]}`,
        );
    }

    //--------------------------------------------------
    // COMMAND: !lz select
    //--------------------------------------------------
    if (text === "!lz select") {
        if (!msg.member.roles.cache.some((r) => r.name === allowedRole))
            return msg.reply("⛔ Kamu tidak memiliki izin.");

        writeLog(`OPEN SELECT oleh ${msg.author.tag}`);

        const menuPattern = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("selectPattern")
                .setPlaceholder("Pilih Pattern")
                .addOptions([
                    { label: "Pattern 1", value: "1" },
                    { label: "Pattern 2", value: "2" },
                    { label: "Pattern 3", value: "3" },
                ]),
        );

        const menuRange = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("selectRange")
                .setPlaceholder("Pilih Range Hari")
                .addOptions([
                    { label: "1 – 7", value: "1-7" },
                    { label: "8 – 14", value: "8-14" },
                    { label: "15 – 21", value: "15-21" },
                    { label: "22 – 28", value: "22-28" },
                    { label: "29 – 31", value: "29-31" },
                ]),
        );

        const embed = new EmbedBuilder()
            .setColor(0x3498db)
            .setTitle("🎛 Pemilihan Pattern & Range Hari")
            .setDescription(
                "Pilih Pattern dan Range Hari untuk preview 7 hari.",
            );

        const dropdownMsg = await msg.reply({
            embeds: [embed],
            components: [menuPattern, menuRange],
            fetchReply: true,
        });

        userSelections[msg.author.id] = { dropdownMessage: dropdownMsg };
    }
});

//--------------------------------------------------
// INTERACTION HANDLER
//--------------------------------------------------
client.on("interactionCreate", async (interaction) => {
    const allowedRole = "Vice Guild Master";

    if (!interaction.member.roles.cache.some((r) => r.name === allowedRole)) {
        return interaction.reply({
            content: "⛔ Tidak ada izin.",
            ephemeral: true,
        });
    }

    const userId = interaction.user.id;
    const sel = userSelections[userId] || {};

    //--------------------------------------------------
    // SELECT PATTERN
    //--------------------------------------------------
    if (
        interaction.isStringSelectMenu() &&
        interaction.customId === "selectPattern"
    ) {
        sel.pattern = Number(interaction.values[0]);
        userSelections[userId] = sel;

        writeLog(`Pilih PATTERN ${sel.pattern}`);

        await interaction.deferUpdate();
        if (sel.pattern && sel.range) sendPreview(interaction, sel);
    }

    //--------------------------------------------------
    // SELECT RANGE
    //--------------------------------------------------
    if (
        interaction.isStringSelectMenu() &&
        interaction.customId === "selectRange"
    ) {
        const [start, end] = interaction.values[0].split("-").map(Number);
        sel.range = { start, end };
        userSelections[userId] = sel;

        writeLog(`Pilih RANGE ${start}-${end}`);

        await interaction.deferUpdate();
        if (sel.pattern && sel.range) sendPreview(interaction, sel);
    }

    //--------------------------------------------------
    // BUTTONS
    //--------------------------------------------------
    if (interaction.isButton()) {
        const dropdownMsg = sel.dropdownMessage;
        const previewMsg = sel.previewMessage;

        //--------------------------------------------------
        // CANCEL
        //--------------------------------------------------
        if (interaction.customId === "cancelPreview") {
            if (previewMsg)
                await previewMsg.edit({
                    content: "❌ Dibatalkan.",
                    embeds: [],
                    components: [],
                });

            if (dropdownMsg) await dropdownMsg.edit({ components: [] });

            return interaction.deferUpdate();
        }

        //--------------------------------------------------
        // SET PATTERN
        //--------------------------------------------------
        if (interaction.customId.startsWith("setPattern_")) {
            const chosen = Number(interaction.customId.split("_")[1]);

            savePattern(chosen);

            if (previewMsg)
                await previewMsg.edit({
                    content: `✔ Pattern berhasil diatur ke **Pattern ${chosen}**`,
                    embeds: [],
                    components: [],
                });

            if (dropdownMsg) await dropdownMsg.edit({ components: [] });

            return interaction.deferUpdate();
        }
    }
});

//--------------------------------------------------
// SEND PREVIEW
//--------------------------------------------------
async function sendPreview(interaction, sel) {
    const preview = generateRangePreview(
        sel.pattern,
        sel.range.start,
        sel.range.end,
    );

    const embed = new EmbedBuilder()
        .setColor(0x3498db)
        .setTitle(
            `📘 Preview Pattern ${sel.pattern} (Hari ${sel.range.start}-${sel.range.end})`,
        )
        .addFields({ name: "Data", value: "```\n" + preview + "\n```" });

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`setPattern_${sel.pattern}`)
            .setLabel("✔ Gunakan Pattern Ini")
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId("cancelPreview")
            .setLabel("❌ Batal")
            .setStyle(ButtonStyle.Danger),
    );

    const previewMsg = await interaction.followUp({
        embeds: [embed],
        components: [row],
        fetchReply: true,
    });

    userSelections[interaction.user.id].previewMessage = previewMsg;
}

//--------------------------------------------------
// LOGIN BOT
//--------------------------------------------------
client.login(process.env.TOKEN);
