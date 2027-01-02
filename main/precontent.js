import { lib, game, ui, get, ai, _status } from "noname";
import "../character/maguro/index.js";
import { maguroHanIds, maguroShenIds } from "../character/maguro/sort.js";

const GUOZHAN_SHEN_IDS = [
	"gz_shen_zhugeliang",
	"gz_shen_liubei",
	"gz_shen_zhangliao",
	"gz_shen_ganning",
	"gz_shen_luxun",
	"gz_shen_simayi",
	"gz_shen_zhouyu",
	"gz_shen_caocao",
	"gz_shen_lvbu",
	"gz_shen_lvmeng",
	"gz_shen_guanyu",
	"gz_shen_zhaoyun",
];

const MIGRATION_KEY = "packMigration";
const MIGRATION_VERSION = 2;

function getGuozhanBanned() {
	return Array.isArray(lib.config.guozhan_banned) ? lib.config.guozhan_banned.slice(0) : [];
}

function addIds(list, ids) {
	let changed = false;
	for (const id of ids) {
		if (!list.includes(id)) {
			list.push(id);
			changed = true;
		}
	}
	return changed;
}

function removeIds(list, ids) {
	let changed = false;
	for (const id of ids) {
		const index = list.indexOf(id);
		if (index >= 0) {
			list.splice(index, 1);
			changed = true;
		}
	}
	return changed;
}

/**
 * 将旧版的两个扩展配置开关（magurohan / maguroshen）与两个独立武将包
 * 迁移为新的「统一武将包 + characterSort 子包」状态。
 * 子包的关闭状态与原生 characterSort 开关一致，写入国战禁将表。
 */
function migrateLegacyPackSettings(config) {
	if (Number(game.getExtensionConfig("金枪鱼国战", MIGRATION_KEY)) >= MIGRATION_VERSION) return;

	const oldConfig = config || {};
	const oldCharacters = Array.isArray(lib.config.characters) ? lib.config.characters.slice(0) : [];
	const hadHanPack = oldCharacters.includes("magurohan");
	const hadShenPack = oldCharacters.includes("maguroshen");
	const hasLegacySettings = "magurohan" in oldConfig || "maguroshen" in oldConfig || hadHanPack || hadShenPack;
	const oldHanSwitch = oldConfig.magurohan;
	const oldShenSwitch = oldConfig.maguroshen;

	// 旧版两个独立武将包 → 统一武将包
	const newCharacters = oldCharacters.filter(name => name !== "magurohan" && name !== "maguroshen");
	const enableUnifiedPack = hasLegacySettings ? hadHanPack || hadShenPack : true;
	if (enableUnifiedPack && !newCharacters.includes("maguro")) {
		newCharacters.push("maguro");
	}
	if (newCharacters.length !== oldCharacters.length || newCharacters.some((name, index) => name !== oldCharacters[index])) {
		lib.config.characters = newCharacters;
		game.saveConfig("characters", newCharacters);
	}

	// 全新安装默认两个子包都开启；从旧版迁移时按旧版实际可用状态迁移
	let hanEnabled;
	let shenEnabled;
	if (!hasLegacySettings) {
		hanEnabled = true;
		shenEnabled = true;
	} else {
		hanEnabled = hadHanPack && oldHanSwitch !== false;
		shenEnabled = hadShenPack && oldShenSwitch !== false;
	}

	const banned = getGuozhanBanned();
	let bannedChanged = false;

	// 旧版神将替换会把原版国战神将整组写入 guozhan_banned；
	// 新版本改为按子包开关在运行时过滤，因此移除旧版自动写入的条目。
	const legacyAutoBanned = game.getExtensionConfig("金枪鱼国战", "maguroshenAutoBanned");
	if (Array.isArray(legacyAutoBanned) && legacyAutoBanned.length) {
		bannedChanged = removeIds(banned, legacyAutoBanned.filter(id => GUOZHAN_SHEN_IDS.includes(id))) || bannedChanged;
	}
	if ("extension_金枪鱼国战_maguroshenAutoBanned" in lib.config) {
		delete lib.config["extension_金枪鱼国战_maguroshenAutoBanned"];
		game.saveConfig("extension_金枪鱼国战_maguroshenAutoBanned");
	}

	if (!hanEnabled) bannedChanged = addIds(banned, maguroHanIds) || bannedChanged;
	if (!shenEnabled) bannedChanged = addIds(banned, maguroShenIds) || bannedChanged;

	if (bannedChanged) {
		lib.config.guozhan_banned = banned;
		game.saveConfig("guozhan_banned", banned);
	}

	// 清理旧版开关配置，避免与新的子包开关冲突
	for (const key of ["extension_金枪鱼国战_magurohan", "extension_金枪鱼国战_maguroshen"]) {
		if (key in lib.config) {
			delete lib.config[key];
			game.saveConfig(key);
		}
	}

	game.saveExtensionConfig("金枪鱼国战", MIGRATION_KEY, MIGRATION_VERSION);
}

/**
 * 金枪鱼神将子包是否处于开启状态：
 * 统一武将包已开启，且神将子包的武将没有全部被禁用。
 */
function isMaguroShenEnabled() {
	if (!Array.isArray(lib.config.characters) || !lib.config.characters.includes("maguro")) return false;
	const banned = Array.isArray(lib.config.guozhan_banned) ? lib.config.guozhan_banned : [];
	return maguroShenIds.some(id => !banned.includes(id));
}

/**
 * 神将替换机制：金枪鱼神将子包开启时，在国战模式禁用原版国战神将；
 * 关闭子包（或关闭整个武将包）时不改写用户的禁将表，原版神将自然恢复。
 */
function installGuozhanShenReplacement() {
	for (const id of GUOZHAN_SHEN_IDS) {
		const previous = lib.characterFilter[id];
		if (previous && previous.__maguroShenFilter) continue;
		const filter = function (mode) {
			if (mode === "guozhan" && isMaguroShenEnabled()) return false;
			return previous ? previous(mode) : true;
		};
		filter.__maguroShenFilter = true;
		lib.characterFilter[id] = filter;
	}
}

export function precontent(config, pack) {
	migrateLegacyPackSettings(config);
	installGuozhanShenReplacement();
}