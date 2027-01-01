/** @type { importCharacterConfig['character'] } */
const character = {
	magurohan_liuxie: {
		sex: "male",
		group: "han",
		hp: 4,
		skills: ["maguro_tianming", "maguro_chensheng"],
		names: "刘|协",
	},
	magurohan_hejin: {
		sex: "male",
		group: "han",
		hp: 4,
		skills: ["maguro_zhaobing", "maguro_yanhuo"],
		names: "何|进",
	},
	magurohan_wangyun: {
		sex: "male",
		group: "han",
		hp: 3,
		skills: ["maguro_shelun", "maguro_fayi"],
		names: "王|允",
	},
	magurohan_dongcheng: {
		sex: "male",
		group: "han",
		hp: 4,
		skills: ["maguro_xuezhao"],
		names: "董|承",
	},
	magurohan_fuwan: {
		sex: "male",
		group: "han",
		hp: 4,
		skills: ["maguro_moukui"],
		names: "伏|完",
	},
	magurohan_kongrong: {
		sex: "male",
		group: "han",
		hp: 3,
		skills: ["maguro_lirang", "maguro_mingshi"],
		names: "孔|融",
	},
	magurohan_hetaihou: {
		sex: "female",
		group: "han",
		hp: 3,
		skills: ["maguro_zhendu", "maguro_qiluan"],
		names: "何|太后",
	},
	magurohan_zhangrang: {
		sex: "male",
		group: "han",
		hp: 3,
		skills: ["maguro_taoluan"],
		names: "张|让",
	},
	magurohan_liuyu: {
		sex: "male",
		group: "han",
		hp: 3,
		skills: ["maguro_zhige", "maguro_chongwang"],
		names: "刘|虞",
	},
	magurohan_taoqian: {
		sex: "male",
		group: "han",
		hp: 3,
		skills: ["maguro_zhaohuo", "maguro_yirang"],
		names: "陶|谦",
	},
	magurohan_huangfusong: {
		sex: "male",
		group: "han",
		hp: 5,
		skills: ["maguro_fanni"],
		names: "皇甫|嵩",
	},
	magurohan_fuhuanghou: {
		sex: "female",
		group: "han",
		hp: 3,
		skills: ["maguro_zhuikong", "maguro_qiuyuan"],
		names: "伏|皇后",
	},
	magurohan_caojie: {
		sex: "female",
		group: "han",
		hp: 3,
		skills: ["maguro_shouzuo", "maguro_zhixi"],
		names: "曹|节",
	},
	magurohan_liuyao: {
		sex: "male",
		group: "han",
		hp: 3,
		skills: ["maguro_niju", "maguro_qunyi"],
		names: "刘|繇",
	},
	magurohan_wufu: {
		sex: "male",
		group: "han",
		hp: 4,
		skills: ["maguro_huairen", "qingnang", "kurou","jijiu"],
		names: "伍|孚",
	},
	magurohan_luzhi: {
		sex: "male",
		group: "han",
		hp: 3,
		skills: ["maguro_mingren", "maguro_zhenliang"],
		names: "卢|植",
	},
};

for (let i in character) {
	character[i].img = "extension/金枪鱼国战/image/character/" + i + ".jpg";
}

export default character;
