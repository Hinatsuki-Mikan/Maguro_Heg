import { game, lib } from "noname";
import character from "./character.js";
import characterTitle from "./title.js";
import characterIntro from "./intro.js";
import skill from "./skill.js";
import translate from "./translate.js";

if (lib.config.extension_金枪鱼国战_maguroshen !== false) {
	game.import("character", function () {
		return {
			name: "maguroshen",
			character,
			characterIntro,
			characterTitle,
			skill,
			translate,
		};
	});
}
