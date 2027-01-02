/**
 * 金枪鱼国战统一武将包的子包划分（无名杀原生 characterSort）。
 * 仅用于管理页面的右侧分类与开关，武将数据本身仍保留在
 * character/magurohan 与 character/maguroshen 目录中。
 */

const maguroHanIds = [
	"magurohan_liuxie",
	"magurohan_hejin",
	"magurohan_wangyun",
	"magurohan_dongcheng",
	"magurohan_fuwan",
	"magurohan_kongrong",
	"magurohan_hetaihou",
	"magurohan_zhangrang",
	"magurohan_liuyu",
	"magurohan_taoqian",
	"magurohan_huangfusong",
	"magurohan_fuhuanghou",
	"magurohan_caojie",
	"magurohan_liuyao",
	"magurohan_wufu",
	"magurohan_luzhi",
];

const maguroShenIds = [
	"maguro_shenguanyu",
	"maguro_shenlvmeng",
	"maguro_shenzhaoyun",
	"maguro_shenzhouyu",
	"maguro_shenzhugeliang",
	"maguro_shenlvbu",
	"maguro_shencaocao",
	"maguro_shensimayi",
];

/** @type { Record<string, string[]> } */
const characterSort = {
	maguro_han: maguroHanIds.slice(),
	maguro_shen: maguroShenIds.slice(),
};

/** @type { Record<string, string> } */
const characterSortTranslate = {
	maguro_han: "汉标",
	maguro_shen: "神将",
};

export { maguroHanIds, maguroShenIds, characterSort, characterSortTranslate };
