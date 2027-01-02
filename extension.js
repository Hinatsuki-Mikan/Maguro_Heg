import { lib, game, ui, get, ai, _status } from "../../noname.js";
import { precontent } from "./main/precontent.js";

const extensionInfo = await lib.init.promises.json(`${lib.assetURL}extension/金枪鱼国战/info.json`);
let extensionPackage = {
	name: "金枪鱼国战",
	config: {},
	help: {},
	package: {},
	precontent,
	content: function (config, pack) {
		// 统一武将包 maguro（含汉标 / 神将两个 characterSort 子包）
		lib.characterGuozhanFilter.add("maguro");

		// 添加新势力 "han"
		if (!lib.group.includes("han")) {
			lib.group.push("han");
		}
		lib.translate.han = "汉";
		lib.translate.han2 = "汉朝";
		lib.translate.hanColor = "#edbf09"; // 汉势力颜色（金色）
	},
	files: { character: [], card: [], skill: [], audio: [] },
};

Object.keys(extensionInfo)
	.filter(key => key !== "name")
	.forEach(key => {
		extensionPackage.package[key] = extensionInfo[key];
	});

export let type = "extension";
export default extensionPackage;