/** @type { importCharacterConfig['character'] } */
const character = {
	maguro_shenguanyu: {
		sex: "male",
		group: "shen",
		hp: 5,
		skills: ["maguro_wushen", "maguro_wushen_forbid_mingzhi", "maguro_wuhun"],
		names: "关|羽",
	},
	maguro_shenlvmeng: {
		sex: "male",
		group: "shen",
		hp: 3,
		skills: ["maguro_shelie", "gongxin"],
		names: "吕|蒙",
	},
    maguro_shenzhaoyun: {
		sex: "male",
		group: "shen",
		hp: 2,
		skills: ["maguro_juejing", "maguro_longhun"],
		names: "赵|云",
	},
    maguro_shenzhouyu: {
		sex: "male",
		group: "shen",
		hp: 4,
		skills: ["gz_qinyin", "maguro_yeyan"],
		names: "周|瑜",
	},
    maguro_shenzhugeliang: {
		sex: "male",
		group: "shen",
		hp: 3,
		skills: ["maguro_qixing", "maguro_kuangfeng", "maguro_dawu"],
		names: "诸葛|亮",
	},
    maguro_shenlvbu: {
		sex: "male",
		group: "shen",
		hp: 5,
		skills: ["maguro_wumou", "maguro_shenfen"],
		names: "吕|布",
	},
    maguro_shencaocao: {
		sex: "male",
		group: "shen",
		hp: 3,
		skills: ["maguro_guixin", "gz_feiying"],
		names: "曹|操",
	},
    maguro_shensimayi: {
		sex: "male",
		group: "shen",
		hp: 3,
		skills: ["maguro_jilue", "gz_lianpo"],
		names: "司马|懿",
	},
};

for (let i in character) {
	character[i].img = "extension/金枪鱼国战/image/character/" + i + ".jpg";
}

export default character;
