import { game, get, _status, lib, ui } from "noname";

/** @type { importCharacterConfig['skill'] } */
const skill = {
	maguro_shelie: {
		audio: "shelie",
		trigger: { player: "drawBefore" },
		filter(event, player) {
			return event.num >= 2 && !player.hasSkill("maguro_shelie_used");
		},
		content() {
			"step 0";
			trigger.cancel();
			player.addTempSkill("maguro_shelie_used", ["phaseZhunbeiAfter", "phaseJudgeAfter", "phaseDrawAfter", "phaseUseAfter", "phaseDiscardAfter", "phaseJieshuAfter"]);
			event.cards = get.cards(5);
			game.cardsGotoOrdering(event.cards);
			event.videoId = lib.status.videoId++;
			game.broadcastAll(
				function (player, id, cards) {
					var str;
					if (player == game.me && !_status.auto) {
						str = "涉猎：获取花色各不相同的牌";
					} else {
						str = "涉猎";
					}
					var dialog = ui.create.dialog(str, cards);
					dialog.videoId = id;
				},
				player,
				event.videoId,
				event.cards
			);
			event.time = get.utc();
			game.addVideo("showCards", player, ["涉猎", get.cardsInfo(event.cards)]);
			game.addVideo("delay", null, 2);
			"step 1";
			var list = [];
			for (var i of cards) {
				list.add(get.suit(i, false));
			}
			var next = player.chooseButton(list.length, true);
			next.set("dialog", event.videoId);
			next.set("filterButton", function (button) {
				for (var i = 0; i < ui.selected.buttons.length; i++) {
					if (get.suit(ui.selected.buttons[i].link) == get.suit(button.link)) {
						return false;
					}
				}
				return true;
			});
			next.set("ai", function (button) {
				return get.value(button.link, _status.event.player);
			});
			"step 2";
			if (result.bool && result.links) {
				event.cards2 = result.links;
			} else {
				event.finish();
			}
			var time = 1000 - (get.utc() - event.time);
			if (time > 0) {
				game.delay(0, time);
			}
			"step 3";
			game.broadcastAll("closeDialog", event.videoId);
			var cards2 = event.cards2;
			player.gain(cards2, "log", "gain2");
		},
		ai: {
			threaten: 1.2,
		},
		subSkill: {
			used: {
				charlotte: true,
			},
		},
	},
	maguro_wushen: {
		audio: "ext:金枪鱼国战/audio/skill:2",
		enable: "chooseToUse",
		filterCard(card) {
			return get.suit(card) == "heart";
		},
		position: "h",
		viewAs: { name: "sha", storage: { maguro_wushen: true } },
		viewAsFilter(player) {
			return player.countCards("h", { suit: "heart" }) > 0;
		},
		filterTarget(card, player, target) {
			return target != player && target.isIn();
		},
		prompt: "将一张红桃手牌当普通【杀】使用（无距离限制）",
		check(card) {
			const val = get.value(card);
			return 5 - val;
		},
		ai: {
			skillTagFilter(player) {
				return player.countCards("h", { suit: "heart" }) > 0;
			},
		},
		mod: {
			targetInRange(card, player, target) {
				if (card.name == "sha") {
					const suit = get.suit(card);
					const usingSkill = !!(_status.event && (_status.event.skill == "maguro_wushen" || _status.event.skill == "maguro_wushen_backup"));
					if (card.storage && card.storage.maguro_wushen) {
						return true;
					}
					if (usingSkill) {
						return true;
					}
					if (suit == "heart" || suit == "unsure") {
					return true;
					}
				}
			},
			globalFrom(from, to, distance) {
				const skillName = _status.event && _status.event.skill;
				if (from == _status.event.player && typeof skillName == "string" && skillName.indexOf("maguro_wushen") === 0) {
					return -Infinity;
				}
			},
		},
	},
	maguro_wuhun: {
        audio: "ext:金枪鱼国战/audio/skill:2",
		trigger: { player: "die" },
		direct: true,
		forceDie: true,
		filter(event, player) {
			if (!event.source || event.source == player || !event.source.isAlive()) {
				return false;
			}
			const killer = event.source;
			if (!killer.group || killer.group == "unknown") {
				return true;
			}
			const killerGroup = killer.group;
			return game.hasPlayer(current => current != player && current.group && current.group != "unknown" && current.group == killerGroup);
		},
		content() {
			"step 0";
			player
				.chooseBool("是否发动【武魂】？")
				.set("forceDie", true)
				.set("ai", () => true);
			"step 1";
			if (!result.bool) {
				event.finish();
				return;
			}
			event.killer = trigger.source;
			if (!event.killer || event.killer == player || !event.killer.isAlive()) {
				event.finish();
				return;
			}
			event.killerGroupKnown = !!(event.killer.group && event.killer.group != "unknown");
			player
				.chooseTarget("【武魂】：选择目标角色", true, function (card, source, target) {
					const killer = _status.event.killer;
					if (!killer || target == source || !target.isAlive()) {
						return false;
					}
					if (!killer.group || killer.group == "unknown") {
						return target == killer;
					}
					return target.group && target.group != "unknown" && target.group == killer.group;
				})
				.set("forceDie", true)
				.set("killer", event.killer)
				.set("prompt", event.killerGroupKnown ? "【武魂】：选择一名与杀死你角色势力相同的其他角色" : "【武魂】：杀死你的角色势力未确定，你只能选择其为目标")
				.set("ai", function (target) {
					return -get.attitude(_status.event.player, target);
				});
			"step 2";
			if (!result.bool || !result.targets || !result.targets.length) {
				event.finish();
				return;
			}
			event.target = result.targets[0];
			player
				.chooseControl("1次", "2次", "3次")
				.set("prompt", "【武魂】：选择判定次数")
				.set("forceDie", true)
				.set("ai", () => "3次");
			"step 3";
			var map = { "1次": 1, "2次": 2, "3次": 3 };
			event.judgeCount = map[result.control] || 1;
			event.judgeCards = [];
			event.index = 0;
			"step 4";
			if (event.index >= event.judgeCount) {
				event.goto(6);
				return;
			}
			event.target.judge();
			"step 5";
			if (result && result.card) {
				event.judgeCards.push(result.card);
			}
			event.index++;
			event.goto(4);
			"step 6";
			var hasHeart = event.judgeCards.some(card => get.suit(card) == "heart");
			if (!hasHeart) {
				event.target.loseHp(event.judgeCount);
			}
		},
	},
	maguro_wushen_forbid_mingzhi: {
		trigger: { player: "useCard" },
		forced: true,
		popup: false,
		charlotte: true,
		priority: 12,
		filter(event, player) {
			if (!event || !event.card || event.card.name != "sha") {
				return false;
			}
			if (get.mode() !== "guozhan") {
				return false;
			}
			if ((player.name1 == "maguro_shenguanyu" || player.name1 == "maguroshen_shenguanyu") && player.isUnseen(0)) {
				return false;
			}
			if ((player.name2 == "maguro_shenguanyu" || player.name2 == "maguroshen_shenguanyu") && player.isUnseen(1)) {
				return false;
			}
			return true;
		},
		content() {
			if (!_status.maguro_wushen_forbid_mingzhi) {
				_status.maguro_wushen_forbid_mingzhi = [];
			}
			_status.maguro_wushen_forbid_mingzhi.add(trigger);
			game.countPlayer2(function (current) {
				current.addTempSkill("maguro_wushen_forbid_mingzhi_block");
			});

			const next = game.createEvent("maguro_wushen_forbid_mingzhi_clear");
			event.next.remove(next);
			trigger.after.add(next);
			next.setContent(function () {
				_status.maguro_wushen_forbid_mingzhi.remove(event.parent);
			});
		},
	},
	maguro_wushen_forbid_mingzhi_block: {
		trigger: { global: "showCharacterBegin" },
		forced: true,
		popup: false,
		charlotte: true,
		priority: 20,
		filter(event, player) {
			if (!_status.maguro_wushen_forbid_mingzhi || !_status.maguro_wushen_forbid_mingzhi.length) {
				return false;
			}
			for (let i = 0; i < _status.maguro_wushen_forbid_mingzhi.length; i++) {
				const evt = _status.maguro_wushen_forbid_mingzhi[i];
				if (evt && evt.player && evt.player != event.player) {
					return true;
				}
			}
			return false;
		},
		content() {
			trigger.untrigger();
			trigger.cancelled = true;
		},
	},
	maguro_juejing: {
		audio: "juejing",
		mod: {
			aiOrder(player, card, num) {
				if (num <= 0 || !player.isPhaseUsing() || !get.tag(card, "recover")) {
					return num;
				}
				if (player.needsToDiscard() > 1) {
					return num;
				}
				return 0;
			},
		},
		trigger: { player: ["phaseDiscardBegin", "dying"] },
		forced: true,
		content() {
			if (trigger.name == "dying") {
				player.draw();
				return;
			}
			player.addTempSkill("maguro_juejing_buff", "phaseDiscardAfter");
		},
		ai: {
			effect: {
				target(card, player, target) {
					if (target.getHp() > 1) {
						return;
					}
					if (get.tag(card, "damage") || get.tag(card, "losehp")) {
						return [1, 0.5];
					}
				},
			},
		},
		subSkill: {
			buff: {
				charlotte: true,
				mod: {
					maxHandcard(player, num) {
						return num + 2;
					},
				},
			},
		},
	},
	maguro_longhun: {
		audio: "longhun",
		mod: {
			aiOrder(player, card, num) {
				if (num <= 0 || !player.isPhaseUsing() || player.needsToDiscard() < 2) {
					return num;
				}
				let suit = get.suit(card, player);
				if (suit === "heart") {
					return num - 3.6;
				}
			},
			aiValue(player, card, num) {
				if (num <= 0) {
					return num;
				}
				let suit = get.suit(card, player);
				if (suit === "heart") {
					return num + 3.6;
				}
				if (suit === "club") {
					return num + 1;
				}
				if (suit === "spade") {
					return num + 1.8;
				}
			},
			aiUseful(player, card, num) {
				if (num <= 0) {
					return num;
				}
				let suit = get.suit(card, player);
				if (suit === "heart") {
					return num + 3;
				}
				if (suit === "club") {
					return num + 1;
				}
				if (suit === "spade") {
					return num + 1;
				}
			},
		},
		locked: false,
		enable: ["chooseToUse", "chooseToRespond"],
		prompt: "将♦牌当做杀，♥牌当做桃，♣牌当做闪，♠牌当做无懈可击使用或打出",
		viewAs(cards, player) {
			if (cards.length) {
				let name = false,
					nature = null;
				switch (get.suit(cards[0], player)) {
					case "club":
						name = "shan";
						break;
					case "diamond":
						name = "sha";
						nature = "fire";
						break;
					case "spade":
						name = "wuxie";
						break;
					case "heart":
						name = "tao";
						break;
				}
				if (name) {
					return { name: name, nature: nature };
				}
			}
			return null;
		},
		async precontent(event, trigger, player) {
			player.addTempSkill("maguro_longhun_used", "phaseAfter");
		},
		logAudio(event, player) {
			return "longhun" + (4 - lib.suit.indexOf(get.suit(event.cards[0], player))) + ".mp3";
		},
		check(card) {
			let player = _status.event.player;
			if (_status.event.type == "phase") {
				let max = 0;
				let name2;
				let list = ["sha", "tao"];
				let map = { sha: "diamond", tao: "heart" };
				for (let i = 0; i < list.length; i++) {
					let name = list[i];
					if (
						player.countCards("hes", function (card) {
							return (name != "sha" || get.value(card) < 5) && get.suit(card, player) == map[name];
						}) > 0 &&
						player.getUseValue({ name: name, nature: name == "sha" ? "fire" : null }) > 0
					) {
						let temp = get.order({ name: name, nature: name == "sha" ? "fire" : null });
						if (temp > max) {
							max = temp;
							name2 = map[name];
						}
					}
				}
				if (name2 == get.suit(card, player)) {
					return name2 == "diamond" ? 5 - get.value(card) : 20 - get.value(card);
				}
				return 0;
			}
			return 1;
		},
		selectCard: 1,
		position: "hes",
		filterCard(card, player, event) {
			event = event || _status.event;
			if (player.hasSkill("maguro_longhun_used")) {
				return false;
			}
			let filter = event._backup.filterCard;
			let name = get.suit(card, player);
			if (name == "club" && filter(get.autoViewAs({ name: "shan" }, "unsure"), player, event)) {
				return true;
			}
			if (name == "diamond" && filter(get.autoViewAs({ name: "sha", nature: "fire" }, "unsure"), player, event)) {
				return true;
			}
			if (name == "spade" && filter(get.autoViewAs({ name: "wuxie" }, "unsure"), player, event)) {
				return true;
			}
			if (name == "heart" && filter(get.autoViewAs({ name: "tao" }, "unsure"), player, event)) {
				return true;
			}
			return false;
		},
		filter(event, player) {
			if (player.hasSkill("maguro_longhun_used")) {
				return false;
			}
			let filter = event.filterCard;
			if (filter(get.autoViewAs({ name: "sha", nature: "fire" }, "unsure"), player, event) && player.countCards("hes", { suit: "diamond" })) {
				return true;
			}
			if (filter(get.autoViewAs({ name: "shan" }, "unsure"), player, event) && player.countCards("hes", { suit: "club" })) {
				return true;
			}
			if (filter(get.autoViewAs({ name: "tao" }, "unsure"), player, event) && player.countCards("hes", { suit: "heart" })) {
				return true;
			}
			if (filter(get.autoViewAs({ name: "wuxie" }, "unsure"), player, event) && player.countCards("hes", { suit: "spade" })) {
				return true;
			}
			return false;
		},
		ai: {
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag) {
				let name;
				switch (tag) {
					case "respondSha":
						name = "sha";
						break;
					case "respondShan":
						name = "shan";
						break;
					case "save":
						name = "tao";
						break;
				}
				if (!get.info("maguro_longhun").hiddenCard(player, name)) {
					return false;
				}
			},
			order(item, player) {
				if (player && _status.event.type == "phase") {
					let max = 0;
					let list = ["sha", "tao"];
					let map = { sha: "diamond", tao: "heart" };
					for (let i = 0; i < list.length; i++) {
						let name = list[i];
						if (
							player.countCards("hes", function (card) {
								return (name != "sha" || get.value(card) < 5) && get.suit(card, player) == map[name];
							}) > 0 &&
							player.getUseValue({
								name: name,
								nature: name == "sha" ? "fire" : null,
							}) > 0
						) {
							let temp = get.order({
								name: name,
								nature: name == "sha" ? "fire" : null,
							});
							if (temp > max) {
								max = temp;
							}
						}
					}
					max /= 1.1;
					return max;
				}
				return 2;
			},
		},
		hiddenCard(player, name) {
			if (player.hasSkill("maguro_longhun_used")) {
				return false;
			}
			const map = {
				wuxie: "spade",
				tao: "heart",
				shan: "club",
				sha: "diamond",
			};
			if (name == "wuxie" && _status.connectMode && player.countCards("hs") > 0) {
				return true;
			}
			return player.countCards("hes", { suit: map[name] });
		},
		subSkill: {
			used: {
				charlotte: true,
				onremove: true,
			},
		},
	},
	maguro_yeyan: {
		audio: "yeyan",
		enable: "phaseUse",
		limited: true,
		skillAnimation: true,
		animationColor: "fire",
		filterTarget: true,
		selectTarget: [1, 3],
		line: "fire",
		multiline: true,
		multitarget: true,
		forceDie: true,
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const damage = target => target.damage("fire");
			await game.doAsyncInOrder(event.targets.sortBySeat(), damage);
		},
		ai: {
			order: 1,
			result: {
				target(player, target) {
					return get.damageEffect(target, player, target);
				},
			},
		},
	},
	maguro_kuangfeng: {
		audio: "kuangfeng",
		trigger: { global: "damageBegin3" },
		direct: true,
		filter(event, player) {
			return !!event.nature;
		},
		async content(event, trigger, player) {
			const topCard = ui.cardPile.firstChild;
			const bottomCard = ui.cardPile.lastChild;
			const result = await player
				.chooseControl("牌堆顶", "牌堆底", "cancel2")
				.set("prompt", "狂风：请选择要亮出的牌")
				.set("prompt2", "亮出牌堆顶或牌堆底的一张牌，红色则此伤害+1，否则你永久失去〖狂风〗")
				.set("topCard", topCard)
				.set("bottomCard", bottomCard)
				.set("target", trigger.player)
				.set("ai", function () {
					const player = _status.event.player;
					const target = _status.event.target;
					if (get.attitude(player, target) >= 0) {
						return "cancel2";
					}
					const topRed = _status.event.topCard && get.color(_status.event.topCard, false) == "red";
					const bottomRed = _status.event.bottomCard && get.color(_status.event.bottomCard, false) == "red";
					if (topRed && !bottomRed) {
						return "牌堆顶";
					}
					if (!topRed && bottomRed) {
						return "牌堆底";
					}
					return "牌堆顶";
				})
				.forResult();
			if (!result.control || result.control == "cancel2") {
				return;
			}
			player.logSkill(event.name, trigger.player);
			const card = result.control == "牌堆底" ? get.bottomCards()[0] : get.cards()[0];
			await player.showCards([card], `${get.translation(player)}发动了【狂风】`);
			if (get.color(card, false) == "red") {
				trigger.num++;
			} else {
				player.removeSkill(event.name);
			}
			await game.cardsDiscard(card);
		},
	},
	maguro_dawu: {
		audio: "dawu",
		trigger: { global: "damageBegin3" },
		direct: true,
		filter(event, player) {
			return !event.nature;
		},
		async content(event, trigger, player) {
			const topCard = ui.cardPile.firstChild;
			const bottomCard = ui.cardPile.lastChild;
			const result = await player
				.chooseControl("牌堆顶", "牌堆底", "cancel2")
				.set("prompt", "大雾：请选择要亮出的牌")
				.set("prompt2", "亮出牌堆顶或牌堆底的一张牌，黑色则此伤害-1，否则你永久失去〖大雾〗")
				.set("topCard", topCard)
				.set("bottomCard", bottomCard)
				.set("target", trigger.player)
				.set("ai", function () {
					const player = _status.event.player;
					const target = _status.event.target;
					if (get.attitude(player, target) <= 0) {
						return "cancel2";
					}
					const topBlack = _status.event.topCard && get.color(_status.event.topCard, false) == "black";
					const bottomBlack = _status.event.bottomCard && get.color(_status.event.bottomCard, false) == "black";
					if (topBlack && !bottomBlack) {
						return "牌堆顶";
					}
					if (!topBlack && bottomBlack) {
						return "牌堆底";
					}
					return "牌堆顶";
				})
				.forResult();
			if (!result.control || result.control == "cancel2") {
				return;
			}
			player.logSkill(event.name, trigger.player);
			const card = result.control == "牌堆底" ? get.bottomCards()[0] : get.cards()[0];
			await player.showCards([card], `${get.translation(player)}发动了【大雾】`);
			if (get.color(card, false) == "black") {
				if (trigger.num > 0) {
					trigger.num--;
				}
			} else {
				player.removeSkill(event.name);
			}
			await game.cardsDiscard(card);
		},
	},
	maguro_qixing: {
		audio: "qixing",
		trigger: { player: "showCharacterAfter" },
		forced: true,
		filter(event, player) {
			if (player.hasSkill("maguro_qixing_used")) {
				return false;
			}
			return event.toShow?.some(name => name == "maguro_shenzhugeliang" || name == "maguroshen_shenzhugeliang");
		},
		async content(event, trigger, player) {
			player.addSkill("maguro_qixing_used");
			const cards = get.cards(7);
			await game.cardsGotoOrdering(cards);
			await player.gain(cards, "draw");
			const handcards = player.getCards("h");
			const result = await player
				.chooseToMove("七星：将七张手牌以任意顺序置于牌堆顶或牌堆底", true)
				.set("list", [["手牌区", handcards], ["牌堆顶"], ["牌堆底"]])
				.set("filterOk", moved => moved[1].length + moved[2].length == 7)
				.set("processAI", function (list) {
					const cards = list[0][1].slice(0).sort((a, b) => get.value(a) - get.value(b));
					const chosen = cards.slice(0, 7);
					const remain = list[0][1].slice(0);
					remain.removeArray(chosen);
					const top = chosen.slice(0, 3);
					const bottom = chosen.slice(3);
					return [remain, top, bottom];
				})
				.forResult();
			if (!result.bool || !result.moved) {
				const put = handcards.slice(0).sort((a, b) => get.value(a) - get.value(b)).slice(0, 7);
				put.reverse();
				await game.cardsGotoPile(put, ["top_cards", put], (event, card) => {
					if (event.top_cards.includes(card)) {
						return ui.cardPile.firstChild;
					}
					return null;
				});
				return;
			}
			const top = result.moved[1] || [];
			const bottom = result.moved[2] || [];
			top.reverse();
			await game.cardsGotoPile(top.concat(bottom), ["top_cards", top], (event, card) => {
				if (event.top_cards.includes(card)) {
					return ui.cardPile.firstChild;
				}
				return null;
			});
		},
		subSkill: {
			used: {
				charlotte: true,
				onremove: true,
			},
		},
	},
    maguro_wumou: {
		audio: "wuqian",
		locked: true,
		mod: {
			cardname(card, player) {
				const type = card?.name && lib.card[card.name] ? lib.card[card.name].type : null;
				if (get.position(card) == "h" && (type == "trick" || type == "delay")) {
					return "sha";
				}
			},
		},
		trigger: { player: "useCard1" },
		direct: true,
		filter(event, player) {
			if (event.card.name != "sha" || !event.cards || !event.cards.length) {
				return false;
			}
			return event.cards.some(card => {
				const type = card?.name && lib.card[card.name] ? lib.card[card.name].type : null;
				return type == "trick" || type == "delay";
			});
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseControl("无双", "方天画戟", "cancel2")
				.set("prompt", "无谋：请选择本次【杀】的附加效果")
				.set("prompt2", "用锦囊牌转化使用的【杀】可以获得“无双”或者【方天画戟】效果")
				.set("ai", () => {
					return "无双";
				})
				.forResult();
			if (!result.control || result.control == "cancel2") {
				return;
			}
			player.logSkill(event.name);
			if (result.control == "无双") {
				player.markAuto("maguro_wumou_wushuang", [trigger.card]);
				if (!trigger.card.storage) {
					trigger.card.storage = {};
				}
				trigger.card.storage.maguro_wumou_wushuang = true;
			} else {
				player.markAuto("maguro_wumou_fangtian", [trigger.card]);
				if (!trigger.card.storage) {
					trigger.card.storage = {};
				}
				trigger.card.storage.maguro_wumou_fangtian = true;
			}
		},
		subSkill: {
			wushuang: {
				trigger: { player: "useCardToPlayered" },
				forced: true,
				charlotte: true,
				filter(event, player) {
					return event.card.name == "sha" && player.getStorage("maguro_wumou_wushuang").includes(event.card) && !event.getParent().directHit.includes(event.target);
				},
				content() {
					const id = trigger.target.playerid;
					const map = trigger.getParent().customArgs;
					if (!map[id]) {
						map[id] = {};
					}
					if (typeof map[id].shanRequired == "number") {
						map[id].shanRequired++;
					} else {
						map[id].shanRequired = 2;
					}
				},
			},
			fangtian: {
				trigger: { player: "useCard2" },
				direct: true,
				charlotte: true,
				filter(event, player) {
					if (event.card.name != "sha") {
						return false;
					}
					if (!player.getStorage("maguro_wumou_fangtian").includes(event.card) && !event.card.storage?.maguro_wumou_fangtian) {
						return false;
					}
					return game.hasPlayer(target => {
						if (event.targets.includes(target)) {
							return false;
						}
						if (!lib.filter.filterTarget(event.card, player, target)) {
							return false;
						}
						if (!target.group || target.group == "unknown") {
							return true;
						}
						for (let i = 0; i < event.targets.length; i++) {
							if (event.targets[i].group && event.targets[i].group != "unknown" && target.group == event.targets[i].group) {
								return false;
							}
						}
						return true;
					});
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("无谋·方天画戟：为此【杀】增加任意名势力均不同的目标", [1, Infinity], (card, player, target) => {
							const cardx = get.event().cardx;
							if (!lib.filter.filterTarget(cardx, player, target)) {
								return false;
							}
							const targets = get.event().targets.concat(ui.selected.targets);
							if (targets.includes(target)) {
								return false;
							}
							if (!target.group || target.group == "unknown") {
								return true;
							}
							for (let i = 0; i < targets.length; i++) {
								if (targets[i].group && targets[i].group != "unknown" && target.group == targets[i].group) {
									return false;
								}
							}
							return true;
						})
						.set("cardx", trigger.card)
						.set("targets", trigger.targets)
						.set("ai", target => {
							const player = get.player();
							return get.effect(target, get.event().cardx, player, player);
						})
						.forResult();
					if (!result.bool || !result.targets?.length) {
						return;
					}
					player.logSkill("maguro_wumou", result.targets);
					trigger.targets.addArray(result.targets);
					player.markAuto("maguro_wumou_fangtian_trigger", [trigger.card]);
				},
			},
			fangtian_trigger: {
				trigger: { player: ["shaMiss", "useCardAfter", "useCardCancelled"] },
				silent: true,
				charlotte: true,
				onremove: true,
				filter(event, player) {
					return player.getStorage("maguro_wumou_fangtian_trigger").includes(event.card);
				},
				content() {
					if (event.triggername == "shaMiss" && player.getStorage("maguro_wumou_fangtian_trigger").includes(trigger.card)) {
						trigger.getParent().excluded.addArray(trigger.getParent().targets);
					} else {
						player.unmarkAuto("maguro_wumou_fangtian_trigger", [trigger.card]);
					}
				},
			},
			clear: {
				trigger: { player: ["useCardAfter", "useCardCancelled"] },
				silent: true,
				charlotte: true,
				filter(event, player) {
					return player.getStorage("maguro_wumou_wushuang").includes(event.card) || player.getStorage("maguro_wumou_fangtian").includes(event.card);
				},
				content() {
					player.unmarkAuto("maguro_wumou_wushuang", [trigger.card]);
					player.unmarkAuto("maguro_wumou_fangtian", [trigger.card]);
					if (trigger.card.storage) {
						delete trigger.card.storage.maguro_wumou_wushuang;
						delete trigger.card.storage.maguro_wumou_fangtian;
					}
				},
			},
		},
		group: ["maguro_wumou_wushuang", "maguro_wumou_fangtian", "maguro_wumou_fangtian_trigger", "maguro_wumou_clear"],
	},
	maguro_shenfen: {
		audio: "ol_shenfen",
		enable: "phaseUse",
		skillAnimation: true,
		animationColor: "metal",
		filter(event, player) {
			return player.checkMainSkill("maguro_shenfen", false) || player.checkViceSkill("maguro_shenfen", false);
		},
		limited: true,
		manualConfirm: true,
		filterTarget: lib.filter.notMe,
		selectTarget: -1,
		multiline: true,
		multitarget: true,
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const targets = event.targets.sortBySeat();
			const damage = target => target.damage(),
				discard = async target => {
					const total = target.countDiscardableCards(target, "he");
					if (!total) {
						return;
					}
					const need = Math.min(4, total);
					const equipCount = target.countDiscardableCards(target, "e");
					if (equipCount >= need) {
						await target.chooseToDiscard("e", true, need);
						return;
					}
					if (equipCount > 0) {
						await target.chooseToDiscard("e", true, equipCount);
					}
					const remain = need - equipCount;
					if (remain > 0) {
						await target.chooseToDiscard("h", true, remain);
					}
				};
			await game.doAsyncInOrder(targets, damage);
			await game.doAsyncInOrder(targets, discard);
			if (player.checkMainSkill(event.name, false)) {
				await player.removeCharacter(0);
			} else {
				await player.removeCharacter(1);
			}
		},
		ai: {
			order: 10,
			result: {
				player(player) {
					let num = -10;
					game.countPlayer(current => {
						if (current != player) {
							num += get.damageEffect(current, player, player);
						}
					});
					return num;
				},
			},
		},
	},
	maguro_guixin: {
		audio: "guixin",
		group: ["maguro_guixin_jianan_update", "maguro_guixin_jianan_trace", "maguro_guixin_jianan_force_clear"],
		limited: true,
		skillAnimation: true,
		animationColor: "thunder",
		mark: true,
		intro: {
			content: "limited",
		},
		getChoices() {
			const list = [];
			const seen = {};
			for (const key in lib.translate) {
				if (!key.endsWith("_info")) {
					continue;
				}
				const lordSkill = key.slice(0, -5);
				if (!lib.skill[lordSkill]) {
					continue;
				}
				const info = lib.translate[key];
				if (typeof info != "string" || !info.includes("君主技") || !info.includes("你便拥有")) {
					continue;
				}
				const match = info.match(/poptip\s*=\s*([^\s>]+)/);
				if (!match || !match[1]) {
					continue;
				}
				const poptipId = String(match[1]).replace(/['"]/g, "");
				if (!poptipId.includes("_")) {
					continue;
				}
				const markerSkill = poptipId.slice(poptipId.indexOf("_") + 1);
				if (!markerSkill || !lib.skill[markerSkill]) {
					continue;
				}
				if (seen[lordSkill]) {
					continue;
				}
				seen[lordSkill] = true;
				list.push({
					lordSkill,
					markerSkill,
					poptipId,
					name: get.translation(markerSkill),
				});
			}
			list.sort((a, b) => a.name.localeCompare(b.name, "zh-Hans-CN"));
			return list;
		},
		isShencaocaoShown(player) {
			const names = ["maguro_shencaocao", "maguroshen_shencaocao"];
			if (names.includes(player.name1)) {
				return !player.isUnseen(0);
			}
			if (names.includes(player.name2)) {
				return !player.isUnseen(1);
			}
			return true;
		},
		canProvide(player, choice) {
			if (get.mode() != "guozhan" || !choice || !choice.lordSkill || !choice.markerSkill) {
				return false;
			}
			if (!lib.skill.maguro_guixin.isShencaocaoShown(player)) {
				return false;
			}
			if (game.hasPlayer(current => current != player && current.hasSkill(choice.markerSkill, null, null, false))) {
				return false;
			}
			return true;
		},
		refresh(player) {
			const choice = player.storage.maguro_guixin_choice;
			if (!choice) {
				if (player.storage.maguro_guixin_effect_enabled) {
					player.removeAdditionalSkill("maguro_guixin_marker_effect");
					player.storage.maguro_guixin_effect_enabled = false;
				}
				return;
			}
			const enabled = lib.skill.maguro_guixin.canProvide(player, choice);
			const previous = !!player.storage.maguro_guixin_effect_enabled;
			if (enabled && !previous) {
				player.addAdditionalSkill("maguro_guixin_marker_effect", [choice.lordSkill]);
				player.storage.maguro_guixin_effect_enabled = true;
			}
			if (!enabled && previous) {
				player.removeAdditionalSkill("maguro_guixin_marker_effect");
				player.storage.maguro_guixin_effect_enabled = false;
			}
			if (_status.maguro_guixin_debug && enabled !== previous) {
				console.debug("[maguro_guixin] effect state changed", {
					player: player.name,
					identity: player.identity,
					markerSkill: choice.markerSkill,
					enabled,
				});
			}
		},
		installZhuProxy() {
			if (get.maguro_guixin_proxy_installed) {
				return;
			}
			get.maguro_guixin_proxy_installed = true;
			if (_status.maguro_guixin_debug) {
				console.warn("[maguro_guixin][debug] zhu proxy installed");
			}
			const originalGetZhu = get.zhu.bind(get);
			get.zhu = function (player, skill, group) {
				const original = originalGetZhu.apply(this, arguments);
				if (original) {
					if (_status.maguro_guixin_debug && (skill == "jianan" || player == "jianan")) {
						console.warn("[maguro_guixin][debug] get.zhu(jianan) hit original", {
							requestPlayer: typeof player == "string" ? null : player?.name,
							zhu: original?.name,
							zhuIdentity: original?.identity,
						});
					}
					return original;
				}
				let currentPlayer = player,
					currentSkill = skill,
					currentGroup = group;
				if (typeof currentPlayer == "string") {
					currentGroup = currentSkill;
					currentSkill = currentPlayer;
					currentPlayer = null;
				}
				if (get.mode() != "guozhan" || !currentSkill) {
					return null;
				}
				const fallback =
					game.findPlayer(target => {
						if (!target.hasSkill("maguro_guixin_marker", null, null, false)) {
							return false;
						}
						const choice = target.storage.maguro_guixin_choice;
						if (!choice || choice.lordSkill != currentSkill || !lib.skill.maguro_guixin.canProvide(target, choice)) {
							return false;
						}
						if (!currentPlayer) {
							return true;
						}
						if (currentPlayer.identity == target.identity) {
							return true;
						}
						if (currentGroup && currentGroup == target.identity) {
							return true;
						}
						return false;
					}) || null;
				if (_status.maguro_guixin_debug && currentSkill == "jianan") {
					console.warn("[maguro_guixin][debug] get.zhu(jianan) fallback", {
						requestPlayer: currentPlayer?.name,
						requestIdentity: currentPlayer?.identity,
						requestGroup: currentGroup,
						result: fallback?.name || null,
						resultIdentity: fallback?.identity,
					});
				}
				return fallback;
			};
		},
		trigger: {
			player: "damageEnd",
		},
		filter(event, player) {
			if (player.storage.maguro_guixin) {
				return false;
			}
			return game.hasPlayer(current => current != player && current.countGainableCards(player, "hej"));
		},
		logTarget(event, player) {
			return game.filterPlayer(current => current != player).sortBySeat(_status.currentPhase);
		},
		async content(event, trigger, player) {
			const useResult = await player
				.chooseBool("是否发动【归心】？")
				.set("ai", () => true)
				.forResult();
			if (!useResult.bool) {
				return;
			}
			player.awakenSkill(event.name);
			await player.gainMultiple(event.targets, "hej");
			const choices = lib.skill.maguro_guixin.getChoices();
			if (_status.maguro_guixin_debug) {
				console.debug("[maguro_guixin] choices", choices.map(i => ({ lordSkill: i.lordSkill, markerSkill: i.markerSkill })));
			}
			if (!choices.length) {
				return;
			}
			const chooseResult = await player
				.chooseButton(["归心：选择一个君主指示物（可取消）", [choices.map(i => i.markerSkill), "skill"]])
				.set("ai", button => {
					const current = choices.find(i => i.markerSkill == button.link);
					if (!current) {
						return 0;
					}
					if (current.markerSkill == "wuziliangjiangdao") {
						return 10;
					}
					if (current.markerSkill == "wuhujiangdaqi") {
						return 9;
					}
					return 1;
				})
				.forResult();
			if (!chooseResult.bool || !chooseResult.links || !chooseResult.links.length) {
				return;
			}
			const selected = choices.find(i => i.markerSkill == chooseResult.links[0]);
			if (!selected) {
				return;
			}
			if (_status.maguro_guixin_debug) {
				console.warn("[maguro_guixin][debug] selected marker", {
					lordSkill: selected.lordSkill,
					markerSkill: selected.markerSkill,
					identity: player.identity,
				});
			}
			player.storage.maguro_guixin_choice = {
				lordSkill: selected.lordSkill,
				markerSkill: selected.markerSkill,
				poptipId: selected.poptipId,
			};
			player.syncStorage("maguro_guixin_choice");
			player.addSkill("maguro_guixin_marker");
			player.markSkill("maguro_guixin_marker");
			lib.skill.maguro_guixin.refresh(player);
		},
		subSkill: {
			jianan_update: {
				charlotte: true,
				silent: true,
				trigger: {
					player: ["phaseBefore", "dieBegin"],
				},
				filter(event, player) {
					const choice = player.storage.maguro_guixin_choice;
					if (!choice || choice.markerSkill != "wuziliangjiangdao") {
						return false;
					}
					if (_status.maguro_guixin_debug) {
						console.warn("[maguro_guixin][debug] jianan_update filter pass", {
							triggername: event.triggername,
							player: player.name,
							identity: player.identity,
							choice,
						});
					}
					return true;
				},
				content() {
					if (_status.maguro_guixin_debug) {
						console.warn("[maguro_guixin][debug] trigger jiananUpdate", {
							player: player.name,
							identity: player.identity,
							triggername: event.triggername,
							hasJiananEff: player.hasSkill("jianan_eff", null, null, false),
							hasRetuxi: player.hasSkill("new_retuxi", null, null, false),
							hasQiaobian: player.hasSkill("qiaobian", null, null, false),
							hasXiaoguo: player.hasSkill("gz_xiaoguo", null, null, false),
							hasJieyue: player.hasSkill("gz_jieyue", null, null, false),
							hasDuanliang: player.hasSkill("gz_duanliang", null, null, false),
						});
					}
					event.trigger("jiananUpdate");
				},
			},
			jianan_force_clear: {
				charlotte: true,
				silent: true,
				trigger: {
					player: "phaseBefore",
				},
				filter(event, player) {
					const choice = player.storage.maguro_guixin_choice;
					if (!choice || choice.markerSkill != "wuziliangjiangdao") {
						return false;
					}
					const tempSkills = player.tempSkills || {};
					return Object.keys(tempSkills).some(skill => {
						const expire = tempSkills[skill];
						if (!expire || typeof expire != "object") {
							return false;
						}
						for (const role of ["player", "source", "target", "global"]) {
							if (!expire[role]) {
								continue;
							}
							const list = Array.isArray(expire[role]) ? expire[role] : [expire[role]];
							if (list.includes("jiananUpdate")) {
								return true;
							}
						}
						return false;
					});
				},
				content() {
					const tempSkills = player.tempSkills || {};
					const toRemove = Object.keys(tempSkills).filter(skill => {
						const expire = tempSkills[skill];
						if (!expire || typeof expire != "object") {
							return false;
						}
						for (const role of ["player", "source", "target", "global"]) {
							if (!expire[role]) {
								continue;
							}
							const list = Array.isArray(expire[role]) ? expire[role] : [expire[role]];
							if (list.includes("jiananUpdate")) {
								return true;
							}
						}
						return false;
					});
					if (toRemove.length) {
						player.removeSkill(toRemove);
						if (_status.maguro_guixin_debug) {
							console.warn("[maguro_guixin][debug] force clear jianan temp skills", {
								player: player.name,
								removed: toRemove,
							});
						}
					}
				},
			},
			jianan_trace: {
				charlotte: true,
				silent: true,
				trigger: {
					global: "jiananUpdate",
				},
				filter(event, player) {
					const choice = player.storage.maguro_guixin_choice;
					if (!choice || choice.markerSkill != "wuziliangjiangdao") {
						return false;
					}
					return event.player == player;
				},
				content() {
					if (_status.maguro_guixin_debug) {
						console.warn("[maguro_guixin][debug] observed jiananUpdate", {
							player: player.name,
							identity: player.identity,
							hasJiananEff: player.hasSkill("jianan_eff", null, null, false),
							hasRetuxi: player.hasSkill("new_retuxi", null, null, false),
							hasQiaobian: player.hasSkill("qiaobian", null, null, false),
							hasXiaoguo: player.hasSkill("gz_xiaoguo", null, null, false),
							hasJieyue: player.hasSkill("gz_jieyue", null, null, false),
							hasDuanliang: player.hasSkill("gz_duanliang", null, null, false),
						});
					}
				},
			},
			marker: {
				charlotte: true,
				direct: true,
				trigger: {
					global: ["phaseBegin", "showCharacterEnd", "hideCharacterEnd", "dieAfter", "changeGroupInGuozhan"],
				},
				filter(event, player) {
					return !!player.storage.maguro_guixin_choice;
				},
				init(player) {
					lib.skill.maguro_guixin.installZhuProxy();
					lib.skill.maguro_guixin.refresh(player);
				},
				onremove(player) {
					player.removeAdditionalSkill("maguro_guixin_marker_effect");
					delete player.storage.maguro_guixin_effect_enabled;
					delete player.storage.maguro_guixin_choice;
				},
				intro: {
					name: "归心指示物",
					content(storage, player) {
						const choice = player.storage.maguro_guixin_choice;
						if (!choice) {
							return "未选择君主指示物";
						}
						const active = lib.skill.maguro_guixin.canProvide(player, choice);
						let str = `当前选择：${get.translation(choice.markerSkill)}`;
						str += active ? "<br>状态：已生效" : "<br>状态：未生效";
						return str;
					},
				},
				content() {
					lib.skill.maguro_guixin.refresh(player);
				},
			},
		},
	},
};

export default skill;
