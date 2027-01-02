import { game } from "noname";
import hanCharacter from "../magurohan/character.js";
import hanTitle from "../magurohan/title.js";
import hanIntro from "../magurohan/intro.js";
import hanSkill from "../magurohan/skill.js";
import hanTranslate from "../magurohan/translate.js";
import shenCharacter from "../maguroshen/character.js";
import shenTitle from "../maguroshen/title.js";
import shenIntro from "../maguroshen/intro.js";
import shenSkill from "../maguroshen/skill.js";
import shenTranslate from "../maguroshen/translate.js";
import { characterSort, characterSortTranslate } from "./sort.js";

const character = { ...hanCharacter, ...shenCharacter };
const characterTitle = { ...hanTitle, ...shenTitle };
const characterIntro = { ...hanIntro, ...shenIntro };
const skill = { ...hanSkill, ...shenSkill };
const translate = {
	maguro: "金枪鱼国战",
	...hanTranslate,
	...shenTranslate,
	...characterSortTranslate,
};

game.import("character", function () {
	return {
		name: "maguro",
		character,
		characterSort: {
			maguro: characterSort,
		},
		characterTitle,
		characterIntro,
		skill,
		translate,
	};
});
