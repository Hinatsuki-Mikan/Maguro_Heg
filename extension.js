import {lib,game,ui,get,ai,_status} from "../../noname.js";
import { precontent } from "./main/precontent.js";

const extensionInfo = await lib.init.promises.json(`${lib.assetURL}extension/金枪鱼国战/info.json`);
let extensionPackage = {
	name: "金枪鱼国战",
	config: {
		magurohan: {
			name: "汉标分包",
			init: true,
			intro: "开启后加载金枪鱼汉标分包（magurohan）",
		},
		maguroshen: {
			name: "神将分包",
			init: true,
			intro: "开启后加载金枪鱼神将分包（maguroshen），并强制禁用原版国战神将（与本体神将相关设置无关）",
		},
	},
	help: {},
	package: {},
	precontent,
	content: function(config,pack){
		const enableHan = lib.config.extension_金枪鱼国战_magurohan !== false;
		const enableShen = lib.config.extension_金枪鱼国战_maguroshen !== false;

		// 不要在 content 里依赖 lib.characterPack.magurohan 是否已存在，
		// 因为 game.import 注册的包会在加载器稍后处理。
		// 直接把包名加入国战过滤器（加载器也会在注册包时自动 add，所以这个操作安全且足够）。
		if (enableHan) {
			lib.characterGuozhanFilter.add("magurohan");
		}
		if (enableShen) {
			lib.characterGuozhanFilter.add("maguroshen");
		}

		// 添加新势力 "han"
		if (enableHan && !lib.group.includes("han")) {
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


