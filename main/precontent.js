import { lib, game, ui, get, ai, _status } from "noname";
import "../character/magurohan/index.js";
import "../character/maguroshen/index.js";
import maguroshenCharacter from "../character/maguroshen/character.js";
import maguroshenTranslate from "../character/maguroshen/translate.js";

export function precontent(config, pack) {
	const enableHan = (!config || config.magurohan !== false) && lib.config.extension_金枪鱼国战_magurohan !== false;
	const enableShen = (!config || config.maguroshen !== false) && lib.config.extension_金枪鱼国战_maguroshen !== false;
	const autoBanKey = "maguroshenAutoBanned";
	const forceBannedGuozhanShen = [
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

	const currentBanned = Array.isArray(lib.config.guozhan_banned) ? lib.config.guozhan_banned.slice(0) : [];
	const storedAutoBanned = game.getExtensionConfig("金枪鱼国战", autoBanKey);
	const autoBanned = Array.isArray(storedAutoBanned) ? storedAutoBanned.slice(0) : forceBannedGuozhanShen.slice(0);

	if (enableShen) {
		lib.characterGuozhanFilter.add("maguroshen");
		if (!lib.characterPack.maguroshen) {
			lib.characterPack.maguroshen = {};
		}
		for (const id in maguroshenCharacter) {
			const converted = get.convertedCharacter(maguroshenCharacter[id]);
			lib.character[id] = converted;
			lib.characterPack.maguroshen[id] = converted;
			for (let i = 0; i < converted.skills.length; i++) {
				lib.skilllist.add(converted.skills[i]);
			}
		}
		for (const key in maguroshenTranslate) {
			if (lib.translate[key] == null) {
				lib.translate[key] = maguroshenTranslate[key];
			}
		}
		for (let i = 0; i < forceBannedGuozhanShen.length; i++) {
			const name = forceBannedGuozhanShen[i];
			if (!currentBanned.includes(name)) {
				currentBanned.push(name);
			}
		}
		lib.config.guozhan_banned = currentBanned;
		game.saveConfig("guozhan_banned", currentBanned);
		game.saveExtensionConfig("金枪鱼国战", autoBanKey, forceBannedGuozhanShen.slice(0));
	} else if (autoBanned.length) {
		let changed = false;
		for (let i = 0; i < autoBanned.length; i++) {
			const name = autoBanned[i];
			if (currentBanned.includes(name)) {
				currentBanned.remove(name);
				changed = true;
			}
		}
		if (changed) {
			lib.config.guozhan_banned = currentBanned;
			game.saveConfig("guozhan_banned", currentBanned);
		}
		game.saveExtensionConfig("金枪鱼国战", autoBanKey, []);
	}

	if (enableHan) {
		lib.translate.magurohan_character_config = "金枪鱼汉标";
	}

	if (enableShen) {
		lib.translate.maguroshen_character_config = "金枪鱼神将";
	}
}
