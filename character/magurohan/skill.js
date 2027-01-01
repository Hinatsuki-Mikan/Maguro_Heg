import { lib, game, ui, get, ai, _status } from "noname";

/** @type { importCharacterConfig['skill'] } */
const skill = {
	// 统一的意见修改器 - 在 debateShowOpinion 时统一处理所有意见变化
	// 供所有议事修改技能（沉声、贞良等）调用
	maguro_opinion_modifier: {
		trigger: { global: "debateShowOpinion" },
		filter(event, player) {
			const debateEvent = event;
			const hasChanges = debateEvent._opinionChanges && Object.keys(debateEvent._opinionChanges).length > 0;
			const notModified = !debateEvent._opinionModified;
			return hasChanges && notModified;
		},
		forced: true,
		priority: 100, // 高优先级，确保最先执行
		async content(event, trigger, player) {
			const debateEvent = trigger;
			debateEvent._opinionModified = true;
			
			const opinionChangesBySide = {};
			
			for (const playerId in debateEvent._opinionChanges) {
				const changeData = debateEvent._opinionChanges[playerId];
				const changedPlayer = changeData.player;
				
				let playerSide = null;
				if (debateEvent.opinions) {
					for (const opinion of debateEvent.opinions) {
						const colorArray = debateEvent[opinion];
						if (colorArray && colorArray.some(item => item[0] === changedPlayer)) {
							playerSide = opinion;
							break;
						}
					}
				}
				
				if (!playerSide) {
					continue;
				}
				
				if (!opinionChangesBySide[playerSide]) {
					opinionChangesBySide[playerSide] = {
						total: 0,
						players: [],
						originalLength: debateEvent[playerSide].length
					};
				}
				
				// 动态累加所有技能的数值修改（自动兼容未来的新技能）
				let playerTotal = 0;
				const skillChanges = {}; // 记录各技能的修改值
				for (const key in changeData) {
					if (key !== 'player' && typeof changeData[key] === 'number') {
						playerTotal += changeData[key];
						skillChanges[key] = changeData[key];
					}
				}
				
				opinionChangesBySide[playerSide].total += playerTotal;
				opinionChangesBySide[playerSide].players.push({
					player: changedPlayer,
					changes: skillChanges, // 记录该玩家所有技能的修改
					total: playerTotal
				});
			}
			
			for (const side in opinionChangesBySide) {
				const sideData = opinionChangesBySide[side];
				const totalChange = sideData.total;
				const originalLength = sideData.originalLength;
				
				if (totalChange === 0) {
					game.log(`本次议事中${['红', '黑', '其他'][['red', 'black', 'others'].indexOf(side)]}方意见数量无变化，仍为${originalLength}`);
					continue;
				}
				
				// 创建修改后的类数组
				const originalArray = debateEvent[side];
				const createModifiedArray = (arr, change) => {
					const obj = {};
					// 复制所有数组元素作为对象属性
					for (let i = 0; i < arr.length; i++) {
						obj[i] = arr[i];
					}
					
					// 自定义 length getter
					Object.defineProperty(obj, 'length', {
						get() {
							return arr.length + change;
						},
						enumerable: false,
						configurable: true
					});
					
					// 正确实现 Symbol.iterator
					obj[Symbol.iterator] = function* () {
						for (let i = 0; i < arr.length; i++) {
							yield this[i];
						}
					};
					
					// 委派数组方法到原数组
					obj.filter = function(...args) { return arr.filter(...args); };
					obj.map = function(...args) { return arr.map(...args); };
					obj.slice = function(...args) { return arr.slice(...args); };
					obj.forEach = function(...args) { return arr.forEach(...args); };
					obj.find = function(...args) { return arr.find(...args); };
					obj.some = function(...args) { return arr.some(...args); };
					obj.join = function(...args) { return arr.join(...args); };
					return obj;
				};
				
				const newArray = createModifiedArray(originalArray, totalChange);
				debateEvent[side] = newArray;
				
				const newLength = originalLength + totalChange;
				game.log(`本次议事中${['红', '黑', '其他'][['red', 'black', 'others'].indexOf(side)]}方意见由${originalLength}变为${newLength}`);
			}
			
			game.removeGlobalSkill("maguro_opinion_modifier");
		},
	},
	
	//刘协
	maguro_tianming: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: {
			target: "useCardToTargeted",
		},
		filter(event, player) {
			return event.card.name === "sha";
		},
		async content(event, trigger, player) {
			const cards = player.getCards("h");
			const discardNum = Math.min(2, cards.length);

			let result;
			if (!cards.length) {
				// 无手牌：直接选择是否摸牌
				result = await player
					.chooseBool("天命：是否摸两张牌？")
					.set("ai", () => true)
					.forResult();
			} else {
				// 有手牌：选择弃置哪些牌
				result = await player
					.chooseToDiscard(
						`天命：是否弃置${discardNum}张手牌并摸两张牌？`,
						[1, cards.length]
					)
					.set("ai", card => {
						if (card.name === 'shan') return 1;
						return 6 - get.value(card);
					})
					.set("selectCard", discardNum)
					.set("cancel", true)
					.forResult();
			}

			if (result.bool) {
				if (result.cards?.length) await player.discard(result.cards);
				await player.draw(2);
			}
		},
		ai: {
			check(event, player) {
				const hasShan = player.countCards("h", { name: "shan" }) > 0;
				const cardCount = player.countCards("h");

				// 没有闪 → 很危险，几乎必发动
				if (!hasShan) {
					if (cardCount <= 2) return true;
					if (player.hp < player.maxHp) return 0.7;
					return 0.5;
				}

				// 有闪：手牌多或受伤时可能发动
				if (player.hp < player.maxHp && cardCount >= 3) return 0.3;
				return false;
			},
		},
	},

	maguro_chensheng: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { global: "chooseToDebateBegin" },
		filter(event, player) {
			return event.list && event.list.includes(player);
		},
		forced: true,
		async content(event, trigger, player) {
			game.log(player, "沉声：摸一张牌");
			await player.draw(1);

			// 检查体力值是否为全场最多（并列最多也算最多）
			const maxHp = Math.max(...game.players.map(p => p.hp));
			if (player.hp < maxHp) {
				game.log(player, "发动了【沉声】，令意见在本次议事中-1");

				const debateEvent = trigger;
				if (!debateEvent._opinionChanges) {
					debateEvent._opinionChanges = {};
				}
				if (!debateEvent._opinionChanges[player.playerid]) {
					debateEvent._opinionChanges[player.playerid] = {};
				}
				debateEvent._opinionChanges[player.playerid].chensheng = -1;
				debateEvent._opinionChanges[player.playerid].player = player;

				if (!debateEvent._opinionModifierAdded) {
					game.addGlobalSkill("maguro_opinion_modifier");
					debateEvent._opinionModifierAdded = true;
				}
			}
		},
		ai: {
			check(event, player) {
				return true;
			},
		},
	},
	
	//王允
	maguro_shelun: {
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h") && game.hasPlayer(current => current != player);
		},
		filterTarget(card, player, target) {
			return player != target;
		},
		async content(event, trigger, player) {
			const num = player.countCards("h"),
				target = event.targets[0],
				targets = game.filterPlayer(current => {
					return current.countCards("h") <= num && current != target;
				});
			if (!targets?.length) {
				return;
			}
			// 播放随机语音 1 或 2
			var audioIndex = Math.random() < 0.5 ? 1 : 2;
			var audio = new Audio('extension/金枪鱼国战/audio/skill/maguro_shelun' + audioIndex + '.mp3');
			audio.volume = 1;
			audio.play();
			await player
				.chooseToDebate(targets)
				.set("callback", function () {
					var result = event.debateResult;
					if (result.bool && result.opinion) {
						var opinion = result.opinion;
						var target = event.getParent(2).target;
						if (opinion && ["red", "black"].includes(opinion)) {
							player.logSkill("maguro_shelun", target, null, null, [opinion == "red" ? 3 : 4]);
							var audio = new Audio('extension/金枪鱼国战/audio/skill/maguro_shelun' + (opinion == "red" ? 3 : 4) + '.mp3');
							audio.volume = 1;
							audio.play();
							if (opinion == "red") {
								player.discardPlayerCard(target, "he", true, 1);
							} else {
								target.damage(1);
							}
						}
					}
				})
				.set("ai", card => {
					var player = _status.event.player;
					var color = player == _status.event.source || get.damageEffect(_status.event.getParent(2).target, player, player) > 0 ? "black" : "red";
					var val = 5 - get.value(card);
					if (get.color(card) == color) {
						val += 10;
					}
					return val;
				})
				.set("aiCard", target => {
					var color = target == _status.event.source || get.damageEffect(_status.event.getParent(2).target, target, target) > 0 ? "black" : "red";
					var hs = target.getCards("h", { color: color });
					if (!hs.length) {
						hs = target.getCards("h");
					}
					return { bool: true, cards: [hs.randomGet()] };
				})
				.set("target", target);
		},
		ai: {
			order: 8,
			expose: 0.2,
			result: { target: -1 },
		},
	},
	maguro_fayi: {
		trigger: { global: "chooseToDebateAfter" },
		filter(event, player) {
			if (!event.targets.includes(player)) {
				return false;
			}
			if (event.red.map(i => i[0]).includes(player)) {
				return event.black.length;
			}
			if (event.black.map(i => i[0]).includes(player)) {
				return event.red.length;
			}
			return false;
		},
		async cost(event, trigger, player) {
			let targets = [];
			if (trigger.red.map(i => i[0]).includes(player)) {
				targets = trigger.black;
			}
			if (trigger.black.map(i => i[0]).includes(player)) {
				targets = trigger.red;
			}
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), [1, 1], (card, player, target) => {
					return _status.event.targets.includes(target);
				})
				.set(
					"targets",
					targets.map(i => i[0])
				)
				.set("ai", target => {
					const player = _status.event.player;
					return get.damageEffect(target, player, player);
				})
				.forResult();
		},
		async content(event, trigger, player) {
			player.logSkill("maguro_fayi", event.targets);
			var audioIndex = Math.random() < 0.5 ? 1 : 2;
			var audio = new Audio('extension/金枪鱼国战/audio/skill/maguro_fayi' + audioIndex + '.mp3');
			audio.volume = 1;
			audio.play();
			const func = async target => await player.discardPlayerCard(target, "he", true, 1);
			await game.doAsyncInOrder(event.targets, func);
		},
		ai: {
			order: 8,
			combo: "maguro_shelun",
		},
	},
	
	//孔融
	maguro_mingshi: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { player: "damageBegin3" },
		forced: true,
		preHidden: true,
		filter(event, player) {
			return event.num > 0 && event.source && event.source.isUnseen(2);
		},
		async content(event, trigger, player) {
			trigger.num--;
		},
		ai: {
			effect: {
				target(card, player, target) {
					if (player.hasSkillTag("jueqing", false, target)) {
						return;
					}
					if (!player.isUnseen(2)) {
						return;
					}
					var num = get.tag(card, "damage");
					if (num) {
						if (num > 1) {
							return 0.5;
						}
						return 0;
					}
				},
			},
		},
	},
	maguro_lirang: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		group: ["maguro_lirang_discard", "maguro_lirang_showcards", "maguro_lirang_debateopinion"],
		subSkill: {
			discard: {
				trigger: {
					player: "loseAfter",
					global: "loseAsyncAfter",
				},
				filter(event, player) {
					if (!game.hasPlayer(current => current != player)) {
						return false;
					}
					if (event.type != "discard" || event.getlx === false) {
						return false;
					}
					var evt = event.getl(player);
					if (!evt || !evt.cards2) {
						return false;
					}
					for (var i = 0; i < evt.cards2.length; i++) {
						if (get.position(evt.cards2[i]) == "d") {
							return true;
						}
					}
					return false;
				},
				async cost(event, trigger, player) {
					if (trigger.delay == false) {
						await game.delay();
					}
					const cards = trigger.getl(player)?.cards2?.filterInD("od"),
						give_map = {};
					if (_status.connectMode) {
						game.broadcastAll(function () {
							_status.noclearcountdown = true;
						});
					}
					do {
						const result =
							cards.length > 1
								? await player
										.chooseButtonTarget({
											createDialog: [`礼让：是否分配本次弃置的牌？`, cards],
											selectButton: [1, Infinity],
											cardsx: cards,
											filterTarget: lib.filter.notMe,
											ai1(button) {
												return get.value(button.link);
											},
											canHidden: true,
											ai2(target) {
												const player = get.player();
												const card = ui.selected.buttons[0].link;
												if (card) {
													return get.value(card, target) * get.attitude(player, target);
												}
												return 1;
											},
										})
										.set("allowChooseAll", true)
										.setHiddenSkill("maguro_lirang")
										.forResult()
								: await player
										.chooseTarget(`礼让：是否令一名角色获得${get.translation(cards)}？`, lib.filter.notMe)
										.set("ai", target => {
											const att = get.attitude(_status.event.player, target);
											if (_status.event.enemy) {
												return -att;
											} else if (att > 0) {
												return att / (1 + target.countCards("h"));
											} else {
												return att / 100;
											}
										})
										.setHiddenSkill("maguro_lirang")
										.set("enemy", get.value(cards[0], player, "raw") < 0)
										.forResult();
						if (result?.bool) {
							if (!result.links?.length) {
								result.links = cards.slice(0);
							}
							cards.removeArray(result.links);
							let id = result.targets[0]?.playerid;
							if (!give_map[id]) {
								give_map[id] = [];
							}
							give_map[id].addArray(result.links);
						} else {
							break;
						}
					} while (cards.length > 0);
					if (_status.connectMode) {
						game.broadcastAll(function () {
							delete _status.noclearcountdown;
							game.stopCountChoose();
						});
					}
					const targets = [],
						lose_list = [];
					for (let i in give_map) {
						let source = (_status.connectMode ? lib.playerOL : game.playerMap)[i];
						lose_list.push([source, give_map[i]]);
						targets.push(source);
					}
					event.result = {
						bool: targets.length > 0,
						targets: targets?.sortBySeat(),
						cost_data: lose_list,
					};
				},
				async content(event, trigger, player) {
					await game
						.loseAsync({
							gain_list: event.cost_data,
							giver: player,
							animate: "gain2",
						})
						.setContent("gaincardMultiple");
				},
				ai: {
					expose: 0.1,
					effect: {
						target(card, player, target, current) {
							if (target.hasFriend() && get.tag(card, "discard")) {
								if (current < 0) {
									return 0;
								}
								return [1, 1];
							}
						},
					},
				},
			},
			
			showcards: {
				trigger: { global: "showCardsFixing" },
				filter(event, player) {
					if (event.player !== player) {
						return false;
					}
					
					if (!game.hasPlayer(current => current != player)) {
						return false;
					}
					
					return true;
				},
				async cost(event, trigger, player) {
					const cards = trigger.result?.cards?.slice(0);
					
					if (!cards || !cards.length) {
						event.result = { bool: false };
						return;
					}
					
					const give_map = {};
					do {
						const result =
							cards.length > 1
								? await player
										.chooseButtonTarget({
											createDialog: [`礼让：是否分配本次展示的手牌？`, cards],
											selectButton: [1, Infinity],
											cardsx: cards,
											filterTarget: lib.filter.notMe,
											ai1(button) {
												return get.value(button.link);
											},
											canHidden: true,
											ai2(target) {
												const player = get.player();
												const card = ui.selected.buttons[0].link;
												if (card) {
													return get.value(card, target) * get.attitude(player, target);
												}
												return 1;
											},
										})
										.set("allowChooseAll", true)
										.setHiddenSkill("maguro_lirang")
										.forResult()
								: await player
										.chooseTarget(`礼让：是否令一名角色获得${get.translation(cards)}？`, lib.filter.notMe)
										.set("ai", target => {
											const att = get.attitude(_status.event.player, target);
											if (_status.event.enemy) {
												return -att;
											} else if (att > 0) {
												return att / (1 + target.countCards("h"));
											} else {
												return att / 100;
											}
										})
										.setHiddenSkill("maguro_lirang")
										.set("enemy", get.value(cards[0], player, "raw") < 0)
										.forResult();
						if (result?.bool) {
							if (!result.links?.length) {
								result.links = cards.slice(0);
							}
							cards.removeArray(result.links);
							let id = result.targets[0]?.playerid;
							if (!give_map[id]) {
								give_map[id] = [];
							}
							give_map[id].addArray(result.links);
						} else {
							break;
						}
					} while (cards.length > 0);
					const lose_list = [];
					for (let i in give_map) {
						let source = (_status.connectMode ? lib.playerOL : game.playerMap)[i];
						lose_list.push([source, give_map[i]]);
					}
					event.result = {
						bool: lose_list.length > 0,
						cost_data: lose_list,
					};
				},
				async content(event, trigger, player) {
					if (event.cost_data && event.cost_data.length > 0) {
						await game
							.loseAsync({
								gain_list: event.cost_data,
								giver: player,
								animate: "gain2",
							})
							.setContent("gaincardMultiple");
					}
				},
				ai: {
					expose: 0.1,
				},
			},
			
			debateopinion: {
				trigger: { global: "debateShowOpinion" },
				filter(event, player) {
					if (event.player !== player) {
						return false;
					}
					
					if (!game.hasPlayer(current => current != player)) {
						return false;
					}
					
					return true;
				},
				async cost(event, trigger, player) {
					// debateShowOpinion 是直接在 debate 事件上触发的
					// 在 cost 函数中，event 是技能 cost 事件，trigger 是 debateShowOpinion 事件
					// 所以需要通过 event.parent._trigger 获取 debateShowOpinion，然后 _trigger.parent 是 debate 事件
					var debateEvent = event.parent?._trigger?.parent;
					
					if (!debateEvent || (!debateEvent.red && !debateEvent.black)) {
						debateEvent = event.parent?._trigger;
					}
					
					if (!debateEvent || (!debateEvent.red && !debateEvent.black)) {
						event.result = { bool: false };
						return;
					}
					
					// 找出玩家在哪一方以及出的牌
					var playerColor = null;
					var playerCard = null;
					
					if (debateEvent.red) {
						var redIndex = debateEvent.red.findIndex(i => i[0] === player);
						if (redIndex !== -1) {
							playerColor = "red";
							playerCard = debateEvent.red[redIndex][1];
						}
					}
					
					if (!playerColor && debateEvent.black) {
						var blackIndex = debateEvent.black.findIndex(i => i[0] === player);
						if (blackIndex !== -1) {
							playerColor = "black";
							playerCard = debateEvent.black[blackIndex][1];
						}
					}
					
					if (!playerColor || !playerCard) {
						event.result = { bool: false };
						return;
					}
					
					const result = await player
						.chooseTarget(`礼让：是否将此议事意见牌交给一名角色？`, lib.filter.notMe)
						.set("ai", target => {
							const att = get.attitude(player, target);
							if (att > 0) {
								return att;
							} else {
								return att / 100;
							}
						})
						.setHiddenSkill("maguro_lirang")
						.forResult();
					
					if (result?.bool) {
						event.result = {
							bool: true,
							targets: result.targets,
							cost_data: [[result.targets[0], [playerCard]]],
						};
					} else {
						event.result = { bool: false };
					}
				},
				async content(event, trigger, player) {
					if (event.cost_data && event.cost_data.length > 0) {
						await game
							.loseAsync({
								gain_list: event.cost_data,
								giver: player,
								animate: "gain2",
							})
							.setContent("gaincardMultiple");
					}
				},
				ai: {
					expose: 0.1,
				},
			},
		},
	},
	//何进
	maguro_zhaobing: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { player: "phaseBegin" },
		filter(event, player) {
			// 检查是否有足够的目标（至少两名角色的攻击范围包含某个目标，包括何进自己）
			return game.hasPlayer(target => {
				if (target === player) return false;
				let count = 0;
				game.players.forEach(p => {
					// 计算所有角色(包括何进，不是目标本身)的攻击范围是否包含目标
					if (p !== target) {
						const distance = get.distance(p, target);
						const range = p.getAttackRange();
						if (distance <= range) {
							count++;
						}
					}
				});
				return count >= 2;
			});
		},
		async content(event, trigger, player) {
			// 过滤出满足条件的目标（至少两名角色的攻击范围内，包括何进自己）
			const validTargets = game.filterPlayer(target => {
				if (target === player) return false;
				let count = 0;
				game.players.forEach(p => {
					// 计算所有角色(包括何进，不是目标本身)的攻击范围是否包含目标
					if (p !== target) {
						const distance = get.distance(p, target);
						const range = p.getAttackRange();
						if (distance <= range) {
							count++;
						}
					}
				});
				return count >= 2;
			});
			
			if (!validTargets.length) {
				return;
			}
			
			// 选择一名目标
			const result = await player
				.chooseTarget(
					"诏兵：选择一名其他角色（必须在至少两名角色的攻击范围内）",
					(card, p, target) => validTargets.includes(target)
				)
				.setHiddenSkill("maguro_zhaobing")
				.forResult();
			
			if (!result?.bool || !result.targets?.length) {
				return;
			}
			
			const selectedTarget = result.targets[0];
			
			// 获取攻击范围内包含选定目标的所有角色（包括何进自己，但不含目标本身）
			const debateParticipants = game.filterPlayer(p => {
				if (p === selectedTarget) return false;
				const distance = get.distance(p, selectedTarget);
				const range = p.getAttackRange();
				return distance <= range;
			});
			
			// 调用何进发起议事
			await player
				.chooseToDebate(debateParticipants)
				.set("ai", card => {
					// AI倾向于亮杀牌
					if (card.name === "sha") {
						return 15;
					}
					return 5 - get.value(card);
				})
				.set("aiCard", target => {
					// 倾向于亮杀
					const cards = target.getCards("h", { name: "sha" });
					if (cards.length) {
						return { bool: true, cards: [cards[0]] };
					}
					// 如果没有杀，随机亮一张
					return { bool: true, cards: [target.getCards("h").randomGet()] };
				})
				.set("callback", async debateEvent => {
					const debateResult = debateEvent.debateResult;
					if (!debateResult?.opinion) {
						return;
					}
					
					const result = debateResult.opinion;
					
					// 找出亮出相应颜色杀的角色
					const targetColor = result === "red" ? "红色" : "黑色";
					const debateData = debateResult[result];
					
					if (!debateData || !debateData.length) {
						return;
					}
					
					// 为每个亮出杀的角色添加使用杀的权限
					for (let i = 0; i < debateData.length; i++) {
						const [participant, card] = debateData[i];
						
						if (!card || card.name !== "sha") {
							continue;
						}
						
						// 玩家选择目标（何进或选定的目标，但不能选自己）
						const targetPrompt = participant === player 
							? `诏兵：你可以对${selectedTarget.name}使用这张【杀】`
							: `诏兵：你可以对何进或${selectedTarget.name}使用这张【杀】`;
						const targetResult = await participant
							.chooseTarget(
								targetPrompt,
								(c, p, t) => (t === player || t === selectedTarget) && t !== participant
							)
							.setHiddenSkill("maguro_zhaobing")
							.set("ai", target => {

								// 获取参与者的真实势力
								let participantRealGroup = participant.group;
								if (participant.isUnseen && participant.isUnseen(0)) {
									// 参与者处于暗置状态，从真实身份获取真实势力
									participantRealGroup = participant.getGuozhanGroup(0);
								}

								
								// 根据势力关系决策
								// 如果被选择的角色没有确定势力（undefined或unknown），就对他出杀
								if (!selectedTarget.group || selectedTarget.group === "unknown") {

									if (target === selectedTarget) return 10;
									if (target === player) return 0;
								}
								// 如果目标的势力和参与者的真实势力不同，就对目标出杀
								else if (selectedTarget.group !== participantRealGroup) {

									if (target === selectedTarget) return 10;
									if (target === player) return 0;
								}
								// 如果目标和参与者势力相同，但参与者和何进的势力不同，就对何进出杀
								else if (selectedTarget.group === participantRealGroup && participantRealGroup !== player.group) {

									if (target === player) return 10;
									if (target === selectedTarget) return 0;
								}
								// 如果都相同，倾向于不出杀
								else {

									return -10;
								}
							})
							.forResult();
						
						if (targetResult?.bool && targetResult.targets?.length) {
							const useTarget = targetResult.targets[0];

							// 让参与者自行选择使用任意一张【杀】（手牌中的、转化的均可）
							await participant
								.chooseToUse(
									`诏兵：是否对${get.translation(useTarget)}使用一张【杀】？`,
									{ name: "sha" }
								)
								.set("filterTarget", (card, player, target) => target === useTarget)
								.set("selectTarget", -1)
								.set("addCount", true)
								.setHiddenSkill("maguro_zhaobing");
						}
					}
				});
		},
		ai: {
			expose: 0.1,
		},
	},
	
	maguro_yanhuo: {
		// 延祸：当你死亡时发动，本局游戏所有角色出牌阶段使用【杀】的上限+1
		trigger: { player: "die" },
		forced: true,
		forceDie: true,
		filter(event, player) {
			return true;
		},
		async content(event, trigger, player) {
			// 为本局游戏增加所有角色的杀牌使用次数+1
			// 使用全局状态存储加成（即使何进死亡，效果也保持）
			if (!_status.yanhuo_sha_bonus) {
				_status.yanhuo_sha_bonus = 0;
			}
			_status.yanhuo_sha_bonus++;
			
			// 显示效果日志
			game.log(player, "延祸：本局游戏所有角色出牌阶段使用【杀】的上限+1");
			
			// 为所有玩家添加技能效果来修改杀牌使用上限
			game.players.forEach(p => {
				if (!p.hasSkill("maguro_yanhuo_effect")) {
					p.addSkill("maguro_yanhuo_effect");
				}
			});
		},
	},
	maguro_yanhuo_effect: {
		// 这个技能用来修改杀牌的使用上限，参考天义技能的实现
		mod: {
			// 修改杀牌的使用次数上限
			cardUsable(card, player, num) {
				if (card.name == "sha") {
					return num + _status.yanhuo_sha_bonus;
				}
			},
		},
	},
	
	//伏完
	maguro_moukui: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { player: "useCardToPlayered" },
		direct: true,
		preHidden: true,
		filter(event, player) {
			return event.card && event.card.name == "sha";
		},
		content() {
			"step 0";
			var list = ["选项一"];
			if (trigger.target.countDiscardableCards(player, "he") > 0) {
				list.push("选项二");
			}
			list.push("背水！");
			list.push("cancel2");
			player
				.chooseControl(list)
				.set("choiceList", ["摸一张牌", "弃置" + get.translation(trigger.target) + "的一张牌", "背水！依次执行以上两项。然后若此【杀】未令其进入濒死状态，则其弃置你的一张牌。"])
				.set("prompt", get.prompt("maguro_moukui", trigger.target))
				.setHiddenSkill("maguro_moukui");
			"step 1";
			if (result.control != "cancel2") {
				var target = trigger.target;
				player.logSkill("maguro_moukui", target);
				if (result.control == "选项一" || result.control == "背水！") {
					player.draw();
				}
				if (result.control == "选项二" || result.control == "背水！") {
					player.discardPlayerCard(target, true, "he");
				}
				if (result.control == "背水！") {
					player.addTempSkill("maguro_moukui_effect");
					var evt = trigger.getParent();
					if (!evt.maguro_moukui_effect) {
						evt.maguro_moukui_effect = [];
					}
					evt.maguro_moukui_effect.add(target);
				}
			}
		},
		subSkill: {
			effect: {
				trigger: { player: "useCardAfter" },
				charlotte: true,
				forced: true,
				filter(event, player) {
					return (
						event.maguro_moukui_effect &&
						event.maguro_moukui_effect.filter(function (current) {
							return (
								current.isIn() &&
								!current.hasHistory("damage", function (evt) {
									return evt._dyinged && evt.card == event.card;
								})
							);
						}).length > 0
					);
				},
				content() {
					var list = trigger.maguro_moukui_effect
						.filter(function (current) {
							return (
								current.isIn() &&
								!current.hasHistory("damage", function (evt) {
									return evt._dyinged && evt.card == trigger.card;
								})
							);
						})
						.sortBySeat();
					for (var i of list) {
						// 获取被杀者（当前玩家i）的真实势力
						let targetRealGroup = i.group;
						if (i.isUnseen && i.isUnseen(0)) {
							// 被杀者处于暗置状态，从真实身份获取真实势力
							targetRealGroup = i.getGuozhanGroup(0);
						}

						// 获取技能发动者（player）的真实势力
						let skillUserRealGroup = player.group;
						if (player.isUnseen && player.isUnseen(0)) {
							// 技能发动者处于暗置状态，从真实身份获取真实势力
							skillUserRealGroup = player.getGuozhanGroup(0);
						}

						i.discardPlayerCard(player, true, "he").set("ai", function (button) {
							// 如果双方势力不同，更倾向弃置装备区的装备
							if (targetRealGroup !== skillUserRealGroup && get.position(button.link) === "e") {
								return 10;
							}
							return 0;
						}).boolline = true;
					}
				},
			},
		},
	},

	//董承
	maguro_xuezhao: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			// 检查是否有至少一名其他且有手牌的角色可以参与议事
			return game.hasPlayer(target => target !== player && target.countCards("h") > 0);
		},
		async content(event, trigger, player) {
			// 步骤1：选择至少一名其他角色参与议事（技能发动者自己也会参与）
			const debateResult = await player
				.chooseTarget("血诏：选择至少一名其他角色与你议事", [1, Infinity], (card, p, target) => {
					// 不能选择自己，且目标必须有手牌
					return target !== player && target.countCards("h") > 0;
				})
				// AI：优先选择己方队友，倾向于最多选择1个势力不明确或不同势力的角色
				.set("ai", target => {
					const source = _status.event.player;
					let sourceGroup = source.group;
					if (source.isUnseen && source.isUnseen(0)) {
						sourceGroup = source.getGuozhanGroup(0);
					}
					let targetGroup = target.group;
					if (target.isUnseen && target.isUnseen(0)) {
						targetGroup = target.getGuozhanGroup(0);
					}
					
					// 判断是否是明确的同阵营队友
					const isSameGroup = sourceGroup && targetGroup && sourceGroup === targetGroup;
					
					if (isSameGroup) {
						// 明确同阵营队友：最高优先级
						return 10;
					} else {
						// 非同阵营或势力不明确的角色：只选择其中座位号最小的一个
						// 找出所有非同阵营的角色
						const allTargets = game.filterPlayer(t => {
							if (t === source || t.countCards("h") === 0) return false;
							let tGroup = t.group;
							if (t.isUnseen && t.isUnseen(0)) {
								tGroup = t.getGuozhanGroup(0);
							}
							// 不是明确的同阵营
							return !(sourceGroup && tGroup && sourceGroup === tGroup);
						});
						
						// 找出座位号最小的那个
						if (allTargets.length > 0) {
							allTargets.sort((a, b) => a.getSeatNum() - b.getSeatNum());
							const selectedTarget = allTargets[0];
							// 只有这个目标才返回正分，其他返回0
							if (target === selectedTarget) {
								return 0.5;
							}
						}
						return 0;
					}
				})
				.setHiddenSkill("maguro_xuezhao")
				.forResult();
			
			if (!debateResult?.bool || !debateResult.targets?.length) {
				return;
			}
			
			const selectedTargets = debateResult.targets;
			
			// 步骤2：构建议事参与者列表，包括技能发动者自己
			const debateParticipants = [player].concat(selectedTargets);
			
			// 步骤3：发起议事
			await player
				.chooseToDebate(debateParticipants)
				.set("ai", card => {
					// 按真实阵营决定偏好颜色：
					// 与董承同阵营 → 倾向亮黑牌；否则 → 倾向亮红牌
					const evt = _status.event;
					const self = evt.player; // 当前亮牌的角色
					const owner = evt.source; // 血招发起者（董承）
					let selfGroup = self.group;
					if (self.isUnseen && self.isUnseen(0)) {
						selfGroup = self.getGuozhanGroup(0);
					}
					let ownerGroup = owner.group;
					if (owner.isUnseen && owner.isUnseen(0)) {
						ownerGroup = owner.getGuozhanGroup(0);
					}
					let preferColor = "red";
					if (selfGroup && ownerGroup && selfGroup === ownerGroup) {
						preferColor = "black";
					}
					// 基础值：不太想亮高价值牌
					let val = 5 - get.value(card, self);
					// 董承本体：额外偏好亮黑色【杀】
					if (self === owner && card.name === "sha" && get.color(card, self) === "black") {
						val += 5;
					}
					// 颜色匹配时大幅加权，模拟 ~0.7 概率偏好
					if (get.color(card, self) === preferColor) {
						val += 7;
					}
					return val;
				})
				.set("aiCard", target => {
					// 先按同样规则决定偏好颜色
					const owner = _status.event.source;
					let selfGroup = target.group;
					if (target.isUnseen && target.isUnseen(0)) {
						selfGroup = target.getGuozhanGroup(0);
					}
					let ownerGroup = owner.group;
					if (owner.isUnseen && owner.isUnseen(0)) {
						ownerGroup = owner.getGuozhanGroup(0);
					}
					let preferColor = "red";
					if (selfGroup && ownerGroup && selfGroup === ownerGroup) {
						preferColor = "black";
					}
					// 董承本体：若有黑色【杀】则优先亮黑杀
					if (target === owner) {
						let blackSha = target.getCards("h", { name: "sha", color: "black" });
						if (blackSha.length) {
							// 在多张黑杀中，优先亮价值最低的一张
							blackSha.sort((a, b) => get.value(a, target) - get.value(b, target));
							return { bool: true, cards: [blackSha[0]] };
						}
					}
					// 一般情况：优先选一张偏好颜色的手牌（价值较低优先）
					let cards = target.getCards("h");
					let best = null;
					for (const c of cards) {
						if (get.color(c, target) === preferColor) {
							if (!best || get.value(c, target) < get.value(best, target)) {
								best = c;
							}
						}
					}
					if (!best && cards.length) {
						best = cards.randomGet();
					}
					if (best) {
						return { bool: true, cards: [best] };
					}
					return { bool: false };
				})
				.set("callback", async function() {
					const debateEvent = this.debateResult;
					
					// 检查玩家是否真的参与了议事（必须出了牌）
					let playerParticipated = false;
					let playerOpinionColor = null;
					
					if (debateEvent.red) {
						const playerInRed = debateEvent.red.find(item => item[0] === player);
						if (playerInRed) {
							playerParticipated = true;
							playerOpinionColor = "red";
						}
					}
					if (debateEvent.black) {
						const playerInBlack = debateEvent.black.find(item => item[0] === player);
						if (playerInBlack) {
							playerParticipated = true;
							playerOpinionColor = "black";
						}
					}
					
					if (!playerParticipated) {
						return;
					}
					
					const debateOpinion = debateEvent.opinion;
					
					// 步骤1：如果议事有结果，添加血诏标记，并记录本回合结果颜色
					if (debateOpinion) {
						// 记录本回合议事结果颜色，供本回合出杀 AI 使用
						player.storage.maguro_xuezhao_lastResult = debateOpinion;
						
						// 在后台存储血诏标记（X为参与议事的其他角色数）
						if (!player.storage.maguro_xuezhao_marks) {
							player.storage.maguro_xuezhao_marks = {};
						}
						
						player.storage.maguro_xuezhao_marks[debateOpinion] = (player.storage.maguro_xuezhao_marks[debateOpinion] || 0) + selectedTargets.length;
						
						// 添加临时技能以处理出牌阶段的效果
						if (!player.hasSkill("maguro_xuezhao_effect")) {
							player.addTempSkill("maguro_xuezhao_effect");
						}
					} else {
					}
					
					// 步骤2：无论议事是否有结果，计算掉血摸牌
					
					let differentColorCount = 0;
					
					// 遍历所有其他参与议事的角色（不包括发动者自己），统计颜色与玩家不同的角色
					selectedTargets.forEach(participant => {
						let participantColor = null;
						
						if (debateEvent.red) {
							const found = debateEvent.red.find(item => item[0] === participant);
							if (found) {
								participantColor = "red";
							}
						}
						if (debateEvent.black) {
							const found = debateEvent.black.find(item => item[0] === participant);
							if (found) {
								participantColor = "black";
							}
						}
						
						// 统计颜色与玩家不同的角色
						if (participantColor && participantColor !== playerOpinionColor) {
							differentColorCount++;
						}
					});
					
					// 执行掉血摸牌
					if (differentColorCount > 0) {
						await player.loseHp(differentColorCount);
						player.draw(differentColorCount);
					} else {
					}
				});
		},
		ai: {
			// 倾向在出牌阶段开始时先考虑是否发动血招
			order: 10,
			expose: 0.2,
			result: {
				player(player) {
					// 如果场上没有其他有手牌的角色可以参与，则不发动
					const hasTarget = game.hasPlayer(target => {
						return target !== player && target.countCards("h") > 0;
					});
					if (!hasTarget) return 0;

					// 1. 若场上有明确的真实同阵营队友，则优先发动
					let selfGroup = player.group;
					if (player.isUnseen && player.isUnseen(0)) {
						selfGroup = player.getGuozhanGroup(0);
					}
					if (selfGroup) {
						const hasFriend = game.hasPlayer(target => {
							if (target === player) return false;
							let targetGroup = target.group;
							if (target.isUnseen && target.isUnseen(0)) {
								targetGroup = target.getGuozhanGroup(0);
							}
							return targetGroup && targetGroup === selfGroup;
						});
						// 有明确队友且自己有黑杀时，价值较高
						if (hasFriend && player.countCards("h", { name: "sha", color: "black" })) {
							return 2;
						}
						// 有明确队友但没黑杀时，价值一般
						if (hasFriend) {
							return 1;
						}
					}

					// 2. 没有明确队友的情况（如全员暗将），如果有黑杀也可以尝试发动
					if (player.countCards("h", { name: "sha", color: "black" })) {
						return 0.5;
					}

					// 3. 其他情况下不发动
					return 0;
				},
			},
		},
	},
	maguro_xuezhao_effect: {
		// 临时技能：处理血诏标记在本阶段内的使用效果
		// 规则：本阶段之后使用的 X 张与议事结果颜色相同的【手牌】无次数限制且不可被响应
		
		// 直接在 useCard0 阶段处理（参考 原版壮誓·不计次数 / 挽弓·不可响应 实现）
		trigger: { player: "useCard0" },
		forced: true,
		charlotte: true,
		popup: false,
		firstDo: true,
		filter(event, player) {
			if (!player.storage.maguro_xuezhao_marks) return false;
			if (!event.card) return false;
			// 注意：此时卡牌已离开手牌区，不能再用位置判断是否为手牌
			const color = get.color(event.card);
			const hasMarks = (player.storage.maguro_xuezhao_marks[color] || 0) > 0;
			return hasMarks;
		},
		content(event, trigger, player) {
			"step 0";
			const color = get.color(trigger.card);
			
			// 1）不计入次数限制：仿照 potzhuangshi_limit
			if (trigger.addCount !== false) {
				trigger.addCount = false;
				const stat = player.getStat().card;
				const name = trigger.card.name;
				if (typeof stat[name] === "number") {
					stat[name]--;
				}
			}
			
			// 2）不可被响应：仿照 potzhuangshi_directHit
			if (trigger.directHit && typeof trigger.directHit.addArray === "function") {
				trigger.directHit.addArray(game.players);
			} else {
			}
			
			// 3）消耗一枚对应颜色的血诏标记
			if (player.storage.maguro_xuezhao_marks[color] > 0) {
				player.storage.maguro_xuezhao_marks[color]--;
			}
			
			"step 1";
		},
		ai: {
			effect: {
				// 本回合内，董承会优先使用与议事结果颜色相同的【杀】
				player_use(card, player, target) {
					if (!player.storage || !player.storage.maguro_xuezhao_lastResult) return;
					if (!card || card.name !== "sha") return;
					const color = get.color(card, player);
					if (color === player.storage.maguro_xuezhao_lastResult) {
						// 略微提高该颜色【杀】的使用优先级
						return [1, 0.3];
					}
				},
			},
		},
		subSkill: {
			// 清理：出牌阶段结束，移除所有标记并删除此技能
			phaseend: {
				trigger: { player: "phaseUseEnd" },
				filter(event, player) {
					return player.hasSkill("maguro_xuezhao_effect") && player.storage.maguro_xuezhao_marks;
				},
				forced: true,
				charlotte: true,
					content(event, trigger, player) {
						"step 0";
						
					// 清理血诏标记
					delete player.storage.maguro_xuezhao_marks;
					delete player.storage.maguro_xuezhao_lastResult;
					
					// 移除临时技能
					player.removeSkill("maguro_xuezhao_effect");
					
					"step 1";
				},
			},
		},
	},

	//何太后
	maguro_zhendu: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { global: "phaseUseBegin" },
		filter(event, player) {
			return /*(get.mode()!='guozhan'||event.player!=player)&&*/ event.player.isIn() && player.countCards("h") > 0 && event.player.hasUseTarget({ name: "jiu" }, null, event);
		},
		direct: true,
		preHidden: true,
		content() {
			"step 0";
			var nono = Math.abs(get.attitude(player, trigger.player)) < 3;
			if (player == trigger.player || get.damageEffect(trigger.player, player, player) <= 0 || !trigger.player.hasUseTarget({ name: "jiu" }, null, trigger)) {
				nono = true;
			} else if (trigger.player.hp > 2) {
				nono = true;
			} else if (trigger.player.hp > 1 && player.countCards("h") < 3 && trigger.player.canUse("sha", player) && !player.countCards("h", "shan") && trigger.player.countCards("h") >= 3) {
				nono = true;
			}
			var next = player.chooseToDiscard(get.prompt2("maguro_zhendu", trigger.player));
			next.set("ai", function (card) {
				if (_status.event.nono) {
					return -1;
				}
				return 7 - get.useful(card);
			});
			next.set("logSkill", ["maguro_zhendu", trigger.player]);
			next.set("nono", nono);
			next.setHiddenSkill("maguro_zhendu");
			"step 1";
			if (result.bool) {
				trigger.player.chooseUseTarget({ name: "jiu" }, true, "noTargetDelay", "nodelayx");
			} else {
				event.finish();
			}
			"step 2";
			if (result.bool && trigger.player != player) {
				trigger.player.damage();
			}
		},
		ai: {
			threaten: 2,
			expose: 0.3,
		},
	},
	maguro_qiluan: {
		audio: "maguro_qiluan2",
		preHidden: true,
		trigger: { global: "phaseEnd" },
		frequent: true,
		filter(event, player) {
			return game.hasPlayer2(function (current) {
				return current.getStat("kill") > 0;
			});
		},
		prompt(event, player) {
			var num = game.countPlayer2(function (current) {
				return (current.getStat("kill") || 0) * (current == player ? 3 : 1);
			});
			return get.prompt("maguro_qiluan") + "（可摸" + get.cnNumber(num) + "张牌）";
		},
		content() {
			player.draw(
				game.countPlayer2(function (current) {
					return (current.getStat("kill") || 0) * (current == player ? 3 : 1);
				})
			);
		},
		subSkill: {
			draw: {
				audio: "maguro_qiluan2",
				trigger: { global: "dieAfter" },
				frequent: true,
				filter(event, player) {
					return /*get.mode()!='guozhan'&&*/ player != event.source;
				},
				content() {
					player.draw();
				},
			},
		},
	},
	maguro_qiluan2: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
	},

	//张让
	maguro_taoluan: {
		trigger: {
			player: ["phaseBegin", "phaseUseBegin"],
		},
		
		filter(event, trigger, player) {
			// 从 event 中获取正确的 player 对象
			const currentPlayer = event?.player || player;
			
			// 检查张让是否有手牌
			if (!currentPlayer || currentPlayer.getCards("h").length === 0) {
				return false;
			}
			
			// 检查本回合是否已经因为颜色不同而失效
			if (currentPlayer?.storage?.maguro_taoluan_failed === true) {
				return false;
			}
			
			const alivePlayers = game.players.length;
			const minSelect = Math.ceil(alivePlayers / 2);
			
			// 检查是否有足够的其他有手牌的角色
			const validTargets = game.countPlayer(target => target !== currentPlayer && target.getCards("h").length > 0);
			return validTargets >= minSelect;
		},
		async cost(event, trigger, player) {
			// 两个阶段都询问是否发动
			if (trigger?.name === "phase" || trigger?.name === "phaseUse") {
				if (player.isAI) {
					// AI倾向于发动技能
					event.result = { bool: true };
				} else {
					event.result = await player.chooseBool("滔乱：是否发动技能？").forResult();
				}
				return;
			}
		},
		async content(event, trigger, player) {
			const alivePlayers = game.players.length;
			const minSelect = Math.ceil(alivePlayers / 2);
			
			// 播放随机语音 1 或 2
			var audioIndex = Math.random() < 0.5 ? 1 : 2;
			var audio = new Audio('extension/金枪鱼国战/audio/skill/maguro_taoluan' + audioIndex + '.mp3');
			audio.volume = 1;
			audio.play();

			// 选择参与者
			let selectResult;
			if (player.isAI) {
				// AI选择：优先选择势力不同或无势力的角色
				const otherPlayers = game.players.filter(target => 
					target !== player && target.getCards("h").length > 0
				);
				
				// 按优先级排序：无势力 > 势力不同 > 势力相同
				const sorted = otherPlayers.sort((a, b) => {
					const playerFaction = get.faction(player);
					const aFaction = get.faction(a);
					const bFaction = get.faction(b);
					
					const aScore = (aFaction !== playerFaction) ? 
						(aFaction === 'qun' ? 2 : 1) : 0;
					const bScore = (bFaction !== playerFaction) ? 
						(bFaction === 'qun' ? 2 : 1) : 0;
					
					return bScore - aScore;
				});
				
				// 选择足够数量的目标
				const selected = sorted.slice(0, Math.max(minSelect, 1));
				selectResult = {
					bool: true,
					targets: selected
				};
			} else {
				selectResult = await player
					.chooseTarget("滔乱：选择至少" + minSelect + "名其他角色与你议事", [minSelect, Infinity], (card, p, target) => {
						return target !== player && target.getCards("h").length > 0;
					})
					.setHiddenSkill("maguro_taoluan")
					.forResult();
			}
			
			if (!selectResult?.bool || !selectResult.targets?.length) {
				return;
			}
			
			const selectedTargets = selectResult.targets;
			const debateParticipants = [player].concat(selectedTargets);
			
			// 发起议事
			await player
				.chooseToDebate(debateParticipants)
				.set("ai", (card, player) => {
					// AI倾向于展示黑色杀或普通锦囊牌
					let score = 5 - get.value(card);
					
					// 黑色杀：减少分数（更优先）
					if (card.color === "black" && card.name === "sha") {
						score -= 3;
					}
					// 普通锦囊（非延时）：减少分数
					else if (get.type(card) === "trick" && get.subtype(card) !== "delay") {
						score -= 1;
					}
					
					return score;
				})
				.set("aiCard", (target, player) => {
					const cards = target.getCards("h");
					if (!cards.length) {
						return { bool: false };
					}
					
					const zhangrang = player; // 张让（主控者）
					const targetFaction = get.faction(target);
					const zhangrFaction = get.faction(zhangrang);
					
					// 概率判断（0.6概率执行优先策略，0.4概率随机）
					if (Math.random() < 0.6) {
						let selectedCard = null;
						
						if (targetFaction === zhangrFaction) {
							// 势力相同：优先展示黑色高价值牌
							const blackCards = cards.filter(c => c.color === "black");
							if (blackCards.length > 0) {
								selectedCard = blackCards.sort((a, b) => get.value(b) - get.value(a))[0];
							}
						} else {
							// 势力不同：优先展示红色低价值牌
							const redCards = cards.filter(c => c.color === "red");
							if (redCards.length > 0) {
								selectedCard = redCards.sort((a, b) => get.value(a) - get.value(b))[0];
							}
						}
						
						// 如果没有符合条件的牌，随机选择
						if (!selectedCard) {
							selectedCard = cards.randomGet();
						}
						
						return { bool: true, cards: [selectedCard] };
					} else {
						// 0.4概率随机选择
						return { bool: true, cards: [cards.randomGet()] };
					}
				})
				.set("callback", async function() {
					const debateEvent = this.debateResult;
					
					// 获取玩家在议事中的信息
					let playerColor = null;
					let playerCard = null;
					const gainedCards = [];
					
					if (debateEvent.red) {
						const playerEntry = debateEvent.red.find(item => item[0] === player);
						if (playerEntry) {
							playerColor = "red";
							playerCard = playerEntry[1];
						}
					}
					if (debateEvent.black) {
						const playerEntry = debateEvent.black.find(item => item[0] === player);
						if (playerEntry) {
							playerColor = "black";
							playerCard = playerEntry[1];
						}
					}
					
					if (!playerColor || !playerCard) {
						return;
					}
					
					// 如果议事结果与玩家颜色相同，获得该颜色的所有展示牌
					if (debateEvent.opinion === playerColor) {
						for (const [p, card] of debateEvent[playerColor]) {
							gainedCards.push(card);
						}
						
						if (gainedCards.length > 0) {
							await player.gain(gainedCards, "draw");
							
							// 检查获得的牌中是否有同名牌
							const sameNameCards = gainedCards.filter(card => card.name === playerCard.name);
							
							if (sameNameCards.length > 0) {
								// 询问是否转化使用一张同名牌
								const cardType = get.type(playerCard);
								const isBasic = ["sha", "shan", "tao"].includes(playerCard.name);
								const isNormalTrick = cardType === "trick" && get.subtype(playerCard) !== "delay";
								
								if (isBasic || isNormalTrick) {
									// 检查转化后的牌是否有合法目标
									const viewAsCard = { name: playerCard.name };
									if (playerCard.nature) {
										viewAsCard.nature = playerCard.nature;
									}
									
									// 检测转化后的牌是否有合法目标（参考蔡文姬默识技能）
									if (player.hasUseTarget(viewAsCard, true, true)) {
										let useResult;
										if (player.isAI) {
											// AI倾向于进行转化使用
											useResult = { bool: true };
										} else {
											useResult = await player.chooseBool("滔乱：是否将一张获得的意见牌当" + get.translation(playerCard.name) + "使用？").forResult();
										}
										
										if (useResult.bool) {
											
											// 创建可选牌列表：从获得的牌中排除展示的牌
											const selectableCards = gainedCards.filter(card => card !== playerCard);
										
											// 创建虚拟牌用于转化（包含原牌的属性）
											const viewAsCard = { name: playerCard.name };
											if (playerCard.nature) {
												viewAsCard.nature = playerCard.nature;
											}
											
											// 临时修改技能的 viewAs 属性，用于转化
											const tempSkillName = "maguro_taoluan_backup";
											game.broadcastAll(
												(name, card, selectableCardsList, isAI) => {
													lib.skill[name] = {
														filterCard: (c) => {
															// 从存储的列表中检查是否可选
															return selectableCardsList.some(card => card === c);
														},
														position: "hs",
														selectCard: 1,
														viewAs: card,
														popname: true,
														log: false,
														// AI优先选择价值最低的牌
														ai: isAI ? 1 : 0,
														aiCard: (cardList) => {
															return cardList.sort((a, b) => get.value(a) - get.value(b))[0];
														},
													};
												},
												tempSkillName,
												viewAsCard,
												selectableCards,
												player.isAI
											);
											
											// 使用 chooseToUse 来进行转化使用
											const next = player.chooseToUse();
											next.logSkill = "maguro_taoluan";
											next.set("openskilldialog", "滔乱：将一张获得的牌当" + get.translation(playerCard.name) + "使用");
											next.set("norestore", true);
											next.set("_backupevent", tempSkillName);
											next.backup(tempSkillName);
											
											// 播放随机语音 3 或 4
											var audioIndex = Math.random() < 0.5 ? 3 : 4;
											var audio = new Audio('extension/金枪鱼国战/audio/skill/maguro_taoluan' + audioIndex + '.mp3');
											audio.volume = 1;
											audio.play();
											const result = await next.forResult();
											if (result?.bool && result?.card) {
												// 直接处理无次数限制：不增加次数计数
												if (result?.event) {
													result.event.addCount = false;
												}
												
												// 在 player.storage 中标记转化牌信息（因为卡牌对象会被重新创建）
												if (!player.storage.maguro_taoluan_viewAsCardName) {
													player.storage.maguro_taoluan_viewAsCardName = result.card.name;
												}
												
												// 添加临时技能处理无次数限制效果
												if (!player.hasSkill("maguro_taoluan_nocount")) {
													player.addTempSkill("maguro_taoluan_nocount");
												}
											}
										}
									}
								}
							}
						}
					}
					// 如果议事结果为 null (平手) 或与玩家颜色不同，失去体力并本回合失效
					else {
						// 播放随机语音 5 或 6
						var audioIndex = Math.random() < 0.5 ? 5 : 6;
						var audio = new Audio('extension/金枪鱼国战/audio/skill/maguro_taoluan' + audioIndex + '.mp3');
						audio.volume = 1;
						audio.play();
						await player.loseHp(1);
						
						// 立即设置失效标记
						if (!player.storage) {
							player.storage = {};
						}
						player.storage.maguro_taoluan_failed = true;
						
						// 添加临时技能用于清理
						player.addTempSkill("maguro_taoluan_disabled");
					}
				});
		},
		ai: {
			expose: 4, // 倾向于发动此技能（4表示很高的优先级）
			order: 10,
			skillTagFilter(player) {
				return true;
			},
		},
	},
	maguro_taoluan_disabled: {
		// 滔乱失效标记技能：当议事结果与玩家颜色不同时添加，阻止技能再次触发
		trigger: { player: "phaseEnd" },
		forced: true,
		charlotte: true,
		content(event, trigger, player) {
			// 在回合结束时，清除失效标记，允许下一个回合发动
			if (player?.storage) {
				player.storage.maguro_taoluan_failed = false;
			}
		},
	},
	maguro_taoluan_nocount: {
		// 滔乱转化牌不计入次数限制：修改该牌的次数限制
		trigger: { player: "useCard1" },
		forced: true,
		charlotte: true,
		popup: false,
		filter(event, player) {
			// 检查本次使用是否被标记为转化使用
			return player.storage?.maguro_taoluan_viewAsCardName === event?.card?.name;
		},
		async content(event, trigger, player) {
			// 清除标记
			player.storage.maguro_taoluan_viewAsCardName = null;
			
			// 删除此技能（仅处理一次）
			player.removeSkill("maguro_taoluan_nocount");
		},
		mod: {
			cardUsable(card, player, num) {
				const cardName = card?.name;
				const markedName = player?.storage?.maguro_taoluan_viewAsCardName;
				
				// 如果该牌被标记为转化使用，增加一次使用次数
				if (cardName === markedName) {
					return (num || 0) + 1;
				}
			},
		},
	},

	//陶谦
	maguro_zhaohuo: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		preHidden: true,
		trigger: { global: "damageEnd" },
		init(player) {
			// 初始化标记列表
			if (!player.storage.maguro_zhaohuo_triggered) {
				player.storage.maguro_zhaohuo_triggered = [];
			}
		},
		filter(event, player) {
			// 初始化标记列表（防御性初始化）
			if (!player.storage.maguro_zhaohuo_triggered) {
				player.storage.maguro_zhaohuo_triggered = [];
			}
			
			// 检查伤害受者是否存在且不是你自己
			if (!event.player || event.player === player) {
				return false;
			}
			
			// 检查是否已经对该角色触发过【招祸】
			if (player.storage.maguro_zhaohuo_triggered.includes(event.player.playerid)) {
				return false;
			}
			
			// 检查伤害是否发生在你的回合内
			// 通过 event 的 parent chain 来找到最近的 phase 事件
			let currentPhasePlayer = null;
			let evt = event;
			while (evt && evt.parent) {
				evt = evt.parent;
				if (evt.name && evt.name.includes("phase") && evt.player) {
					currentPhasePlayer = evt.player;
					break;
				}
			}
			
			if (currentPhasePlayer !== player) {
				return false;
			}
			
			// 检查该角色是否在本 phase 中已经被【招祸】处理过
			// 使用受害者的 playerid 标记，避免重复触发
			const victimKey = "maguro_zhaohuo_" + event.player.playerid;
			if (player.storage[victimKey]) {
				return false;
			}
			
			// 检查伤害受者的手牌或装备区是否有牌
			const hasCards = event.player.getCards("he").length > 0;
			
			if (!hasCards) {
				return false;
			}
			
			return true;
		},
		prompt(event, player) {
			return get.prompt("maguro_zhaohuo");
		},
		forced: true,
		ai() {
			return 10;
		},
		async content(event, trigger, player) {
			const victim = trigger.player;  // 伤害受者
			
			// 标记已经对该角色触发过【招祸】
			if (!player.storage.maguro_zhaohuo_triggered) {
				player.storage.maguro_zhaohuo_triggered = [];
			}
			if (!player.storage.maguro_zhaohuo_triggered.includes(victim.playerid)) {
				player.storage.maguro_zhaohuo_triggered.push(victim.playerid);
			}
			
			// 获取伤害受者的手牌和装备
			const heCards = victim.getCards("he");
			
			if (heCards.length === 0) {
				return;
			}
			
			let selectedCard;
			
			// AI 逻辑：如果受害者是 AI
			if (victim.isUnderControl && victim.isUnderControl() === false) {
				// 获取陶谦和受害者的真实势力
				let taoqianRealGroup = player.group;
				if (player.isUnseen && player.isUnseen(0)) {
					taoqianRealGroup = player.getGuozhanGroup(0);
				}
				
				let victimRealGroup = victim.group;
				if (victim.isUnseen && victim.isUnseen(0)) {
					victimRealGroup = victim.getGuozhanGroup(0);
				}
				
				if (taoqianRealGroup === victimRealGroup) {
					// 同阵营：优先给闪、无懈可击或高价值牌，避免给杀
					const priorityCards = heCards.filter(card => {
						const cardName = get.name(card);
						return cardName === "shan" || cardName === "wuxie" || 
							get.value(card, victim) >= 5;
					});
					
					if (priorityCards.length > 0) {
						selectedCard = priorityCards[Math.floor(Math.random() * priorityCards.length)];
					} else {
						selectedCard = heCards.filter(card => get.name(card) !== "sha")[
							Math.floor(Math.random() * heCards.filter(card => get.name(card) !== "sha").length)
						];
						if (!selectedCard) {
							selectedCard = heCards[0];
						}
					}
				} else {
					// 不同阵营：倾向于给杀和低价值牌（概率0.7）
					if (Math.random() < 0.7) {
						const weakCards = heCards.filter(card => {
							return get.name(card) === "sha" || get.value(card, victim) <= 2;
						});
						selectedCard = weakCards.length > 0 ? 
							weakCards[Math.floor(Math.random() * weakCards.length)] :
							heCards[Math.floor(Math.random() * heCards.length)];
					} else {
						selectedCard = heCards[Math.floor(Math.random() * heCards.length)];
					}
				}
			} else {
				// 玩家控制：正常选择
				const chooseResult = await victim.chooseCard(
					"招祸：须展示并交给" + player.name + "一张手牌或装备区的牌",
					1,
					"he"
				).forResult();
				
				if (!chooseResult?.cards || chooseResult.cards.length === 0) {
					return;
				}
				
				selectedCard = chooseResult.cards[0];
			}
			
			// 展示该牌
			victim.showCards(selectedCard);
			
			// 将牌交给你
			await victim.give(selectedCard, player);
			
			// 标记该角色已经在本 phase 中被【招祸】处理过
			const victimKey = "maguro_zhaohuo_" + victim.playerid;
			player.storage[victimKey] = true;
			
			// 添加限制技能：本回合你不能使用、打出或弃置同牌名的牌
			const cardName = selectedCard.name;
			
			player.addTempSkill("maguro_zhaohuo_limit", { player: "phaseEnd" });
			player.markAuto("maguro_zhaohuo_limit", cardName);
			
			// 在回合结束时清除【招祸】触发标记
			player.addTempSkill("maguro_zhaohuo_clear", { player: "phaseEnd" });
		},
	},
	
	// 清除招祸触发标记的临时技能
	maguro_zhaohuo_clear: {
		forced: true,
		onremove(player, skill) {
			// 清除所有 maguro_zhaohuo_* 开头的标记
			const keysToRemove = [];
			for (const key in player.storage) {
				if (key.startsWith("maguro_zhaohuo_")) {
					keysToRemove.push(key);
				}
			}
			keysToRemove.forEach(key => {
				delete player.storage[key];
			});
		},
	},
	
	// 招祸限制技能：不能使用、打出或弃置同牌名的牌
	maguro_zhaohuo_limit: {
		charlotte: true,
		intro: {
			content(storage) {
				return "本回合不能使用、打出或弃置" + get.translation(storage) + "牌";
			},
		},
		init(player, skill) {
			if (!player.storage[skill]) {
				player.storage[skill] = [];
			}
		},
		mark: true,
		onremove: true,
		mod: {
			// 不能弃置
			cardDiscardable(card, player) {
				const markedCardNames = player.storage.maguro_zhaohuo_limit;
				if (markedCardNames && markedCardNames.includes(get.name(card))) {
					return false;
				}
			},
			// 不能使用
			cardEnabled(card, player) {
				const markedCardNames = player.storage.maguro_zhaohuo_limit;
				if (markedCardNames && markedCardNames.includes(get.name(card))) {
					const handCards = player.getCards("h");
					const cardsToCheck = [card];
					if (Array.isArray(card.cards)) {
						cardsToCheck.addArray(card.cards);
					}
					for (const c of cardsToCheck) {
						if (handCards.includes(c)) {
							return false;
						}
					}
				}
			},
			// 不能作为响应
			cardRespondable(card, player) {
				const markedCardNames = player.storage.maguro_zhaohuo_limit;
				if (markedCardNames && markedCardNames.includes(get.name(card))) {
					const handCards = player.getCards("h");
					const cardsToCheck = [card];
					if (Array.isArray(card.cards)) {
						cardsToCheck.addArray(card.cards);
					}
					for (const c of cardsToCheck) {
						if (handCards.includes(c)) {
							return false;
						}
					}
				}
			},
			// 不能保存
			cardSavable(card, player) {
				const markedCardNames = player.storage.maguro_zhaohuo_limit;
				if (markedCardNames && markedCardNames.includes(get.name(card))) {
					const handCards = player.getCards("h");
					const cardsToCheck = [card];
					if (Array.isArray(card.cards)) {
						cardsToCheck.addArray(card.cards);
					}
					for (const c of cardsToCheck) {
						if (handCards.includes(c)) {
							return false;
						}
					}
				}
			},
		},
		// 弃牌阶段的特殊处理
		group: ["maguro_zhaohuo_limit_discard"],
		subSkill: {
			discard: {
				trigger: { player: "phaseDiscardBefore" },
				forced: true,
				charlotte: true,
				filter(event, player) {
					const markedCardNames = player.storage.maguro_zhaohuo_limit;
					if (!markedCardNames || markedCardNames.length === 0) {
						return false;
					}
					
					const handCards = player.getCards("h");
					const maxCards = player.getHandcardLimit();
					// 只有手牌数大于上限且被限制的牌数量大于上限时才需要处理
					const limitedCards = handCards.filter(card => markedCardNames.includes(get.name(card)));
					return handCards.length > maxCards && limitedCards.length > maxCards;
				},
				content() {
					// 替换弃牌阶段的内容
					trigger.setContent(lib.skill.maguro_zhaohuo_limit_discard.phaseDiscard);
				},
				phaseDiscard: async function() {
					// 这是新的弃牌阶段内容
					var player = this.player;
					const markedCardNames = player.storage.maguro_zhaohuo_limit;
					const handCards = player.getCards("h");
					const maxCards = player.getHandcardLimit();
					const unlimitedCards = handCards.filter(card => !markedCardNames.includes(get.name(card)));
					
					// 弃置所有其他牌（会触发弃置相关效果）
					if (unlimitedCards.length > 0) {
						await player.discard(unlimitedCards);
					}
					
					// 向全场展示手牌
					player.showHandcards();
				},
			},
		},
	},
	maguro_yirang: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			// 检查是否有手牌
			if (!player.countCards("h")) {
				return false;
			}
			
			// 检查所有手牌是否均不可使用
			return !player.hasCard(card => {
				return player.hasUseTarget(card, true, true);
			});
		},
		filterTarget(card, player, target) {
			return player !== target;
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const handCards = player.getCards("h");
			
			if (handCards.length === 0) {
				return;
			}
			
			// 展示所有手牌
			await player.showHandcards();
			
			// 将所有手牌交给目标角色
			await player.give(handCards, target);
			
			// 回复1点体力
			await player.recover(1);
		},
		ai: {
			order: 8,
			result: { 
				target(player) {
					// 找出所有友方角色
					const allies = game.filterPlayer(target => {
						return target !== player && get.attitude(player, target) > 0;
					});
					
					// 如果有友方，优先选择友方
					if (allies.length > 0) {
						return allies[0];
					}
					
					// 没有友方的情况，只在1血时才发动
					if (player.hp === 1) {
						const targets = game.filterPlayer(target => target !== player);
						if (targets.length > 0) {
							return targets[0];
						}
					}
					
					// 没有友方且不是1血，不发动技能
					return null;
				}
			},
		},
	},

	//皇甫嵩
	maguro_fanni: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: {
			global: "damage",
		},
		prompt() {
			return "是否发动【燔逆】？";
		},
		filter(event, player) {
			// 检查伤害是否为属性伤害（火/雷）
			if (!event.nature || (event.nature !== "fire" && event.nature !== "thunder")) {
				return false;
			}
			
			// 检查是否被标记为燔逆伤害，避免无限递归（皇甫嵩用燔逆视为使用的火攻伤害不触发）
			if (event.storage && event.storage.maguro_fanni) {
				return false;
			}
			
			// 检查是否正在处理燔逆（避免虚拟火攻再次触发燔逆）
			if (game.maguro_fanni_using) {
				return false;
			}
			
			// 判断触发条件
			let isTargetAlly = false;
			
			// 伤害受者与皇甫嵩势力相同
			if (event.player && event.player.group === player.group) {
				isTargetAlly = true;
			}
			
			// 伤害来源与皇甫嵩势力相同（包括皇甫嵩本人）
			let isSourceAlly = false;
			if (event.source && event.source.group === player.group) {
				isSourceAlly = true;
			}
			
			if (!isTargetAlly && !isSourceAlly) {
				return false;
			}
			
			return true;
		},
		ai(event, trigger, player) {
			const source = trigger.source;
			const target = trigger.player;
			
			// 如果技能对象和自己的势力相同且满血，则不发动
			if (target.group === player.group && target.hp === target.maxHp) {
				return 0;
			}
			
			// 否则倾向于发动技能
			return 10;
		},
		async content(event, trigger, player) {
			const source = trigger.source;
			const target = trigger.player;
			const damageValue = trigger.num || 1;
			
			// 标记此伤害，避免无限递归
			trigger.storage = trigger.storage || {};
			trigger.storage.maguro_fanni = true;
			
			// 存储燔逆数据到全局状态，供 prevent 子技能使用
			game.fanniData = {
				source: source,
				target: target,
				damageValue: damageValue,
			};
			
			// 临时获得防止伤害的技能
			player.addTempSkill("maguro_fanni_prevent");
			
			// 创建虚拟火攻，不消耗玩家的真实牌
			const card = { name: "huogong" };
			
			// 设置全局标志，标记正在处理燔逆虚拟火攻
			game.maguro_fanni_using = true;
			
			try {
				// 使用虚拟火攻
				await player.useCard(card, target, false);
			} finally {
				// 清除全局标志
				game.maguro_fanni_using = false;
			}
			
			// 清除燔逆数据
			game.fanniData = null;
		},
	},
	maguro_fanni_prevent: {
		trigger: { global: "damageBegin2" },
		forced: false,
		prompt() {
			return "是否发动【燔逆】防止此属性伤害？";
		},
		filter(event, player) {
			// 检查是否有燔逆的数据
			if (!game.fanniData) {
				return false;
			}
			
			const fanni = game.fanniData;
			
			// 检查伤害来源是燔逆的使用者
			if (event.source !== fanni.source) {
				return false;
			}
			
			// 检查伤害受者是目标
			if (event.player !== fanni.target) {
				return false;
			}
			
			// 检查伤害是否为属性伤害
			if (!event.nature || (event.nature !== "fire" && event.nature !== "thunder")) {
				return false;
			}
			
			return true;
		},
		ai(event, trigger, player) {
			// 如果伤害目标和自己势力相同，会选择防止伤害回血
			const fanni = game.fanniData;
			if (fanni && fanni.target && fanni.target.group === player.group) {
				return 10;
			}
			
			// 伤害目标是敌方时的处理
			if (fanni && fanni.target && fanni.target.group !== player.group) {
				// 统计场上各势力的人数
				const groupCount = {};
				const allPlayers = game.filterPlayer(p => p !== player);
				
				allPlayers.forEach(p => {
					if (!groupCount[p.group]) {
						groupCount[p.group] = 0;
					}
					groupCount[p.group]++;
				});
				
				// 找出人数最多的势力
				let maxCount = 0;
				let maxGroup = null;
				let isUnique = true;
				
				for (const group in groupCount) {
					if (groupCount[group] > maxCount) {
						maxCount = groupCount[group];
						maxGroup = group;
						isUnique = true;
					} else if (groupCount[group] === maxCount && groupCount[group] > 0) {
						isUnique = false;
					}
				}
				
				// 如果有唯一人数最多的势力，且既不是皇甫嵩的势力也不是目标的势力
				if (isUnique && maxGroup && maxGroup !== player.group && maxGroup !== fanni.target.group) {
					return 10;
				}
			}
			
			// 其他情况不防止伤害
			return 0;
		},
		async content(event, trigger, player) {
			const fanni = game.fanniData;
			const damageValue = fanni.damageValue;
			const target = fanni.target;
			
			// 防止此伤害
			trigger.cancel();
			
			// 让受伤角色回复等量体力
			await target.recover(damageValue);
		},
	},

	//曹节
	maguro_shouzuo: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { global: ["gainAfter", "loseAfter", "loseAsyncAfter"] },
		usable: 1,
		filter(event, player) {
			const hasEligibleTarget = () => {
				return game.hasPlayer(current => current.countCards("h") <= player.countCards("h"));
			};
			// lose: 自己的手牌被弃置
			if (event.name === "lose") {
				if (event.type !== "discard" || !event.player || !event.player.isIn()) {
					return false;
				}
				if (event.player !== player) {
					return false;
				}
				const lost = event.getl(player)?.hs || [];
				return lost.length > 0 && hasEligibleTarget();
			}
			// gain: 他人获得了自己的手牌
			if (event.name === "gain") {
				if (event.giver || event.getParent().name === "gift") {
					return false;
				}
				if (!event.player || event.player === player) {
					return false;
				}
				const gained = event.getg(event.player) || [];
				const lost = event.getl(player)?.hs || [];
				const matched = gained.some(card => lost.includes(card));
				return matched && hasEligibleTarget();
			}
			// loseAsync: 处理异步弃置或异步获得
			if (event.name === "loseAsync") {
				if (event.type === "discard") {
					const lost = event.getl(player)?.hs || [];
					return lost.length > 0 && hasEligibleTarget();
				}
				if (event.type === "gain") {
					if (event.giver || !event.player || !event.player.isIn()) {
						return false;
					}
					if (event.player === player) {
						return false;
					}
					const gained = event.getg(event.player) || [];
					const lost = event.getl(player)?.hs || [];
					const matched = gained.some(card => lost.includes(card));
					return matched && hasEligibleTarget();
				}
			}
			return false;
		},
		async content(event, trigger, player) {
			const targets = game.filterPlayer(current => current.countCards("h") <= player.countCards("h"));
			if (!targets.length) return;

			const result = await player
				.chooseBool(`守祚：是否令手牌数不大于你的角色依次执行"天命"效果？`)
				.forResult();
			if (!result.bool) return;

			player.logSkill("maguro_shouzuo", targets);

			// 依次让每个目标执行天命：弃至多2张手牌（不足则全弃，可自选），摸2张牌
			for (const target of targets) {
				const cards = target.getCards("h");
				const discardNum = Math.min(2, cards.length);

				if (cards.length) {
					await target
						.chooseToDiscard(`守祚：请弃置${discardNum}张手牌`, [discardNum, discardNum], true)
						.set("ai", card => 6 - get.value(card))
						.set("forced", true);
				}
				await target.draw(2);
			}
		},
		ai: {
			check(event, player) {
				const targets = game.filterPlayer(current => current.countCards("h") <= player.countCards("h"));
				const otherTargets = targets.filter(current => current !== player);
				const sameGroupCount = otherTargets.filter(current =>
					player.group && current.group && current.group === player.group
				).length;
				const diffGroupCount = otherTargets.length - sameGroupCount;

				if (!otherTargets.length) return 0;
				if (sameGroupCount >= diffGroupCount) return 0.9;
				if (diffGroupCount > sameGroupCount) return 0.3;
				return 0.7;
			},
		},
	},
	maguro_zhixi: {
		/**
		 * 掷玺：当你死亡时，可以令杀死你的角色本局内延时锦囊判定结果反转
		 */
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { player: "die" },
		forceDie: true,
		filter(event) {
			return event.source && event.source.isIn();
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2(event.skill))
				.forResult();
		},
		async content(event, trigger, player) {
			const source = trigger.source;
			source.addSkill("maguro_zhixi_reverse");
			source.addMark("maguro_zhixi_reverse", 1, false);
		},
		logTarget: "source",
		ai: {
			check(event, player) {
				const source = event.getTrigger().source;
				if (!player.group || source.group !== player.group) {
					return true;
				}
				return false;
			},
		},
		subSkill: {
			reverse: {
				charlotte: true,
				onremove: true,
				marktext: "厄",
				intro: {
					name: "掷玺",
					content: "本局游戏内计算【乐不思蜀】【兵粮寸断】【闪电】的判定结果反转",
				},
				trigger: { player: "judgeBefore" },
				filter(event, player) {
					return ["lebu", "bingliang", "shandian"].includes(event.card?.name);
				},
				firstDo: true,
				forced: true,
				locked: false,
				async content(event, trigger, player) {
					if (player.countMark("maguro_zhixi_reverse") > 0) {
						trigger.judgeFromZhixi = trigger.judge;
						trigger.judge = function (card) {
							const { player, judgeFromZhixi } = this;
							let result = judgeFromZhixi(card);
							result *= -1;
							return result;
						};
					}
				},
			},
		},
	},
	
	//刘虞
	maguro_zhige: {
		/**
		 * 止戈：每回合限一次，当一名角色成为【杀】的目标后，
		 * 若你与那名角色距离不大于1，而且你不是【杀】的使用者，
		 * 那么你让你、这张【杀】的所有目标角色、以及使用者中有手牌的角色议事
		 * （如果其中有手牌的角色数不大于1则这个技能无须询问是否发动）。
		 * 议事展示意见后，无论结果如何，此【杀】的使用者可以（若结果为红色则必须）
		 * 选择获得一张其他角色展示的意见牌，然后取消此【杀】的所有目标。
		 */
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { global: "useCardToTargeted" },
		usable: 1,
		filter(event, player) {
			const source = event.player;
			const targets = event.targets;
			
			// 检查是否是【杀】
			if (event.card?.name !== "sha") {
				return false;
			}
			
			// 检查使用者不是自己
			if (source === player) {
				return false;
			}
			
			// 检查是否有目标
			if (!targets || targets.length === 0) {
				return false;
			}
			
			// 检查自己是否与任何一个目标的距离不大于1
			let hasValidTarget = false;
			for (const target of targets) {
				const dist = get.distance(player, target);
				if (dist <= 1) {
					hasValidTarget = true;
					break;
				}
			}
			
			if (!hasValidTarget) {
				return false;
			}
			
			// 收集有手牌的参与议事的角色
			const debateParticipantsSet = new Set();
			
			// 加入自己（如果有手牌）
			if (player.countCards("h") > 0) {
				debateParticipantsSet.add(player);
			}
			
			// 加入目标（如果有手牌）
			for (const target of targets) {
				if (target.countCards("h") > 0) {
					debateParticipantsSet.add(target);
				}
			}
			
			// 加入使用者（如果有手牌）
			if (source.countCards("h") > 0) {
				debateParticipantsSet.add(source);
			}
			
			const debateParticipantCount = debateParticipantsSet.size;
			
			// 如果有手牌的参与者数不大于1，技能无法发动
			if (debateParticipantCount <= 1) {
				return false;
			}
			
			return true;
		},
		async content(event, trigger, player) {
			const source = trigger.player;
			const targets = trigger.targets;
			
			// 收集参与议事的角色：自己、所有目标、使用者（中有手牌的）
			const debateParticipantsSet = new Set();
			
			// 加入自己
			if (player.countCards("h") > 0) {
				debateParticipantsSet.add(player);
			}
			
			// 加入所有【杀】的目标
			for (const target of targets) {
				if (target.countCards("h") > 0) {
					debateParticipantsSet.add(target);
				}
			}
			
			// 加入使用者
			if (source.countCards("h") > 0) {
				debateParticipantsSet.add(source);
			}
			
			const debateParticipants = Array.from(debateParticipantsSet);
			
			// 保存变量用于闭包
			const shaSource = source;  // 【杀】的使用者
			const shaTargets = targets;  // 【杀】的目标
			const participantCount = debateParticipants.length;
			
			// 进行议事
			await player
				.chooseToDebate(debateParticipants)
				.set("ai", card => {
					// AI策略：根据立场选择合适颜色的牌
					const currentPlayer = _status.event.player;
					const cardValue = get.value(card);
					const cardColor = get.color(card);
					
					if (currentPlayer === shaSource) {
						// 使用者：无论如何都倾向于亮黑牌（希望杀能打中）
						if (cardColor === "black") {
							return 20 - cardValue;
						} else {
							return -10 - cardValue;
						}
					} else if (shaTargets.includes(currentPlayer)) {
						// 目标：倾向于亮红牌（希望杀被取消），但不亮桃，价值高的不愿意亮
						if (cardColor === "red") {
							if (card.name === "tao") {
								return -100;
							}
							return 20 - cardValue;
						} else {
							return 5 - cardValue;
						}
					} else {
						// 中立方（刘虞）：根据参与人数和牌价值权衡，倾向出低价值红牌
						if (cardColor === "red") {
							if (card.name === "tao") {
								return -100;
							}
							const participantPenalty = participantCount * 2;
							return 15 - cardValue - participantPenalty;
						} else {
							const participantBonus = participantCount * 2;
							return 10 - cardValue + participantBonus;
						}
					}
				})
				.set("aiCard", targetPlayer => {
					// AI选牌逻辑：根据ai评分来选择得分最高的牌
					const handCards = targetPlayer.getCards("h");
					if (!handCards.length) return { bool: false };
					
					// 为每张牌计算评分（使用和.set("ai")相同的逻辑）
					const cardScores = handCards.map(card => {
						const cardValue = get.value(card);
						const cardColor = get.color(card);
						let score;
						
						if (targetPlayer === shaSource) {
							// 使用者：倾向黑牌
							if (cardColor === "black") {
								score = 20 - cardValue;
							} else {
								score = -10 - cardValue;
							}
						} else if (shaTargets.includes(targetPlayer)) {
							// 目标：倾向红牌（希望杀被取消）
							if (cardColor === "red") {
								// 绝对不选桃
								if (card.name === "tao") {
									score = -100;
								} else {
									score = 20 - cardValue;
								}
							} else {
								// 黑牌得分低
								score = 5 - cardValue;
							}
						} else {
							// 中立方（刘虞）
							if (cardColor === "red") {
								// 绝对不选桃
								if (card.name === "tao") {
									score = -100;
								} else {
									const participantPenalty = participantCount * 2;
									score = 15 - cardValue - participantPenalty;
								}
							} else {
								// 黑牌
								const participantBonus = participantCount * 2;
								score = 10 - cardValue + participantBonus;
							}
						}
						
						return { card, score };
					});
					
					// 选择得分最高的牌
					cardScores.sort((a, b) => b.score - a.score);
					const selectedCard = cardScores[0].card;
					
					return { bool: true, cards: [selectedCard] };
				})
				.set("callback", async debateEvent => {
					const debateResult = debateEvent?.debateResult;
					
					if (!debateResult) {
						return;
					}
					
					const redOpinions = debateResult.red || [];
					const blackOpinions = debateResult.black || [];
					const resultColor = debateResult.opinion; // 'red', 'black', 或 undefined（平局）
					
					// 收集所有非使用者本人的意见牌（红+黑）
					const allOpinions = [...redOpinions, ...blackOpinions];
					const otherOpinions = allOpinions.filter(([owner]) => owner !== source);
					
					// 筛选仍然在手牌中的牌
					let availableOpinions = otherOpinions.filter(([owner, card]) => {
						return owner.getCards('h').some(c => c.cardid === card.cardid);
					});
					
					if (!availableOpinions.length) {
						return;
					}
					
					const isRedResult = resultColor === 'red';

					player.logSkill("maguro_zhige", targets);
					
					// 构建明任同款对话框：每张牌下方标注所属角色名
					const selectableCards = availableOpinions.map(([, card]) => card);
					const cardOwnerMap = new Map(availableOpinions.map(([o, c]) => [c, o]));
					
					const dialogTitle = isRedResult
						? "止戈：议事结果为红色，你必须选择一张意见牌获得之并取消此【杀】所有目标"
						: "止戈：是否选择一张意见牌获得之并取消此【杀】所有目标？";
					
					const selectDialog = ui.create.dialog(dialogTitle, selectableCards, true);
					
					// 在每个卡牌按钮下方添加所属角色名
					for (let i = 0; i < availableOpinions.length; i++) {
						const [owner] = availableOpinions[i];
						const button = selectDialog.buttons[i];
						if (button) {
							game.createButtonCardsetion(get.translation(owner), button);
						}
					}
					
					// chooseButton 让杀的使用者选择
					const chooseConfig = {
						dialog: selectDialog,
						closeDialog: true,
						ai: button => {
							if (!button.link) return 0;
							const targetCard = button.link;
							const targetOwner = cardOwnerMap.get(targetCard);
							let score = get.value(targetCard);
							// 优先从不同阵营角色那里拿好牌
							if (targetOwner && source.group && targetOwner.group !== source.group) score += 5;
							return score;
						}
					};
					
					if (isRedResult) {
						// 强制选择（无取消按钮）
						chooseConfig.selectButton = [1, 1];
						chooseConfig.forced = true;
					} else {
						// 可选（允许取消）
						chooseConfig.selectButton = [0, 1];
					}
					
					const chooseResult = await source.chooseButton(chooseConfig).forResult();
					
					// 未选择（仅非强制模式可能）
					if (!chooseResult?.bool || !chooseResult.links?.length) {
						return;
					}
					
					const selectedCard = chooseResult.links[0];
					const selectedOwner = cardOwnerMap.get(selectedCard);
					
					if (!selectedOwner?.getCards('h').some(c => c.cardid === selectedCard.cardid)) {
						return;
					}
					
					// 杀的使用者获得该牌
					await selectedOwner.give(selectedCard, source, "bySelf");
					game.log(source, "获得了", selectedOwner, "的意见牌", selectedCard);
					
					// 取消此杀的所有目标
					trigger.targets.length = 0;
					if (trigger.getParent()) {
						trigger.getParent().triggeredTargets1.length = 0;
					}
					game.log("止戈：", source, "取消了此杀的所有目标");
				});
		},
		ai: {
			check(event, player) {
				const source = event.player;
				const targets = event.targets;
				
				if (!targets || targets.length === 0) {
					return false;
				}
				
				// 如果目标只有自己，且参与议事的只有自己和使用者两人，则不发动
				if (targets.length === 1 && targets.includes(player)) {
					// 计算参与议事的人数
					const debateParticipantsSet = new Set();
					
					// 自己有手牌
					if (player.countCards("h") > 0) {
						debateParticipantsSet.add(player);
					}
					
					// 目标（就是自己）有手牌
					for (const target of targets) {
						if (target.countCards("h") > 0) {
							debateParticipantsSet.add(target);
						}
					}
					
					// 使用者有手牌
					if (source.countCards("h") > 0) {
						debateParticipantsSet.add(source);
					}
					
					// 如果只有2个人参与议事（刘虞和使用者），则不发动
					if (debateParticipantsSet.size === 2) {
						return false;
					}
				}
				
				// 检查目标中是否有明确的队友
				for (const target of targets) {
					const attitude = get.attitude(player, target);
					// 态度>3视为明确的队友
					if (attitude > 3) {
						return true;
					}
				}
				
				return false;
			},
		},
	},

	maguro_chongwang: {
		/**
		 * 崇望：当你死亡时，你可以选择让杀死你的角色获得"罪"标记
		 * 拥有"罪"标记的角色死亡时，杀死他的角色摸三张牌
		 */
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { player: "die" },
		forceDie: true,
		filter(event) {
			return event.source && event.source.isIn();
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2(event.skill))
				.forResult();
		},
		async content(event, trigger, player) {
			const source = trigger.source;
			// 给杀死者添加"罪"标记和配套技能
			source.addMark("maguro_chongwang_zui", 1, false);
			source.addSkill("maguro_chongwang_zui");
		},
		logTarget: "source",
		ai: {
			check(event, player) {
				const source = event.getTrigger().source;
				// 如果杀死你的角色和你的势力不同，则发动技能
				if (!player.group || source.group !== player.group) {
					return true;
				}
				return false;
			},
		},
		subSkill: {
			zui: {
				// 必须是独立技能，不受主技能失效影响
				charlotte: false,
				// 标记永不移除
				onremove: false,
				marktext: "罪",
				intro: {
					name: "崇望",
					content: "当你死亡时，杀死你的角色摸三张牌",
				},
				trigger: { player: "die" },
				forceDie: true,
				filter(event) {
					return event.source && event.source.isIn();
				},
				forced: true,
				async content(event, trigger, player) {
					const source = trigger.source;
					await source.draw(3);
				},
				logTarget: "source",
			},
		},
	},
	
	// 卢植

	maguro_zhenliang: {
		/**
		 * 贞良：当你参与议事时，你可以令你展示牌的一方在结算中视为多展示了X张牌（X为你已损失的体力值）
		 */
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { global: "chooseToDebateBegin" },
		filter(event, player) {
			if (!event.list || !event.list.includes(player)) {
				return false;
			}
			
			let maxHp = player.maxHp;
			if (!maxHp && player.node && player.node.hpmax) {
				maxHp = parseInt(player.node.hpmax.textContent);
			}
			if (!maxHp && lib.character && lib.character[player.name]) {
				maxHp = lib.character[player.name][2];
			}
			if (!maxHp) {
				maxHp = 3;
			}
			
			const lostHp = maxHp - player.hp;
			return lostHp > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2(event.skill))
				.forResult();
		},
		async content(event, trigger, player) {
			let maxHp = player.maxHp;
			if (!maxHp && player.node && player.node.hpmax) {
				maxHp = parseInt(player.node.hpmax.textContent);
			}
			if (!maxHp && lib.character && lib.character[player.name]) {
				maxHp = lib.character[player.name][2];
			}
			if (!maxHp) {
				maxHp = 3;
			}
			
			const lostHp = maxHp - player.hp;
			
			if (lostHp <= 0) {
				return;
			}
			
			const debateEvent = trigger;
			if (!debateEvent._opinionChanges) {
				debateEvent._opinionChanges = {};
			}
			if (!debateEvent._opinionChanges[player.playerid]) {
				debateEvent._opinionChanges[player.playerid] = {};
			}
			debateEvent._opinionChanges[player.playerid].zhenliang = lostHp;
			debateEvent._opinionChanges[player.playerid].player = player;
			
			game.log(player, `发动了【贞良】，令意见在本次议事中+${lostHp}`);
			
			if (!debateEvent._opinionModifierAdded) {
				game.addGlobalSkill("maguro_opinion_modifier");
				debateEvent._opinionModifierAdded = true;
			}
		},
		ai: {
			check(event, player) {
				// AI如果可能的话必发动
				return true;
			},
		},
		subSkill: {},
	},
	
	maguro_mingren: {
		/**
		 * 明任：准备阶段、或当你成为【杀】的目标后，你可以与任意名角色议事，
		 * 意见与结果相同的角色可以依次与一名意见与结果不同的角色交换其手牌中的意见牌。
		 */
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: {
			target: "useCardToTargeted",
			player: "phaseZhunbeiBegin"
		},
		filter(event, player) {
			if (event.name === "useCardToTargeted" && event.card.name !== "sha") return false;
			return game.hasPlayer(current => current !== player && current.countCards('h') > 0);
		},
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget(
				get.prompt2("maguro_mingren"),
				[1, Infinity],
				(card, player, target) => target !== player && target.countCards('h') > 0
			).set("ai", target => {
				let score = target.countCards('h');
				// 优先选不同阵营的目标（他们的好牌更值得换走）
				if (target.group && player.group && target.group !== player.group) score += 5;
				return score;
			}).forResult();
		},
		async content(event, trigger, player) {
			const targets = event.targets;
			if (!targets?.length) return;

			// 判断触发类型：是否为【杀】目标触发（此时需要防御优先）
			const isShaTarget = trigger.name === "useCardToTargeted";

			const debateParticipants = [player].concat(targets);

			// 注意：必须使用 callback 模式，不能用 forResult()
			// forResult() 无法正确处理 chooseToDebate 的嵌套 chooseCardOL 子事件
			const next = player.chooseToDebate(debateParticipants);
			next.set("ai", card => {
				let value = 5 - get.value(card);
				if (player.isDamaged() || isShaTarget) {
					// 受伤或被杀时优先亮黑色牌（争取黑方胜利，以便后续换防御牌）
					if (get.color(card) === 'black') value += 6;
					// 保留闪用于防御
					if (card.name === 'shan') value += 3;
				}
				return value;
			});
			next.set("aiCard", target => {
				const hs = target.getCards('h');
				if (!hs.length) return { bool: false };
				let selected = hs[0], minVal = get.value(selected);
				for (const card of hs) {
					let v = get.value(card);
					if (player.isDamaged() && card.name === 'shan') v += 2;
					if (v < minVal) { minVal = v; selected = card; }
				}
				return { bool: true, cards: [selected] };
			});
			next.set("callback", async (debateEvent) => {
				const result = debateEvent.debateResult;
				if (!result?.bool || !result?.opinion) return; // 平局或无结果

				player.logSkill("maguro_mingren", targets);

				const winColor = result.opinion;
				const loseColor = winColor === 'red' ? 'black' : 'red';

				const winSide = result[winColor] || [];
				const loseSide = result[loseColor] || [];
				if (!winSide.length || !loseSide.length) return;

				// 收集败方中展示牌仍在手牌区的牌
				let availableLoseCards = loseSide.filter(
					([owner, card]) => owner.getCards('h').includes(card)
				);
				if (!availableLoseCards.length) return;

				// 胜方角色按座次依次选择
				const winPlayers = winSide.map(i => i[0]).sortBySeat();

				for (const currentWinner of winPlayers) {
					const winnerData = winSide.find(i => i[0] === currentWinner);
					if (!winnerData) continue;
					const winnerCard = winnerData[1];

					// 检查胜方展示牌是否还在手牌区
					if (!currentWinner.getCards('h').includes(winnerCard)) continue;

					// 更新可选败方牌
					availableLoseCards = availableLoseCards.filter(
						([owner, card]) => owner.getCards('h').includes(card)
					);
					if (!availableLoseCards.length) break;

					const cardOwnerMap = new Map(availableLoseCards.map(([o, c]) => [c, o]));

					// 构建自定义对话框：每张牌下方标注所属角色名
					const selectableCards = availableLoseCards.map(([, card]) => card);
					const selectDialog = ui.create.dialog(
						`明任：是否用${get.translation(winnerCard)}交换一张牌？`,
						selectableCards,
						true
					);

					// 在每个卡牌按钮下方添加所属角色名
					for (let i = 0; i < availableLoseCards.length; i++) {
						const [owner] = availableLoseCards[i];
						const button = selectDialog.buttons[i];
						if (button) {
							game.createButtonCardsetion(get.translation(owner), button);
						}
					}

					// selectButton: [0,1] 允许选0张牌（即不交换），并获得确定/取消按钮
					const chooseResult = await currentWinner
						.chooseButton({
							selectButton: [0, 1],
							dialog: selectDialog,
							closeDialog: true,
							ai: button => {
								if (!button.link) return 0;
								const targetCard = button.link;
								const targetOwner = cardOwnerMap.get(targetCard);
								let score = get.value(targetCard) - get.value(winnerCard);

								// 受伤时优先换桃防御
								if (currentWinner.isDamaged() && targetCard.name === 'tao') score += 12;

								// 被杀触发时优先换闪来响应杀（同时也换桃）
								if (isShaTarget && targetCard.name === 'shan') score += 10;
								if (isShaTarget && targetCard.name === 'tao') score += 8;

								// 优先从不同阵营角色那里换高质量牌
								if (targetOwner && currentWinner.group && targetOwner.group !== currentWinner.group) score += 5;

								// 不换价值更低的牌（避免亏本交易）
								if (score < 0) score -= 10;

								return score;
							}
						})
						.forResult();

					// links 为空表示选择了"不交换"（0张牌）
					if (!chooseResult?.bool || !chooseResult.links?.length) continue;

					const selectedCard = chooseResult.links[0];
					const selectedOwner = cardOwnerMap.get(selectedCard);
					if (!selectedOwner?.getCards('h').includes(selectedCard)) continue;

					// 执行交换（使用 give 方法实现卡牌飞行动画）
					await currentWinner.give(winnerCard, selectedOwner);
					await selectedOwner.give(selectedCard, currentWinner);
					game.log(currentWinner, "用", winnerCard, "交换了", selectedOwner, "的", selectedCard);
				}
			});
			await next;
		},
		ai: {
			order: 10,
			result: { player: 1 }
		}
	},

	//刘繇
	maguro_niju: {
		/**
		 * 逆拒：每回合限一次，一名其他角色于其摸牌阶段外摸牌后，
		 * 若本回合上一个摸牌的角色不是其，则你可以与其拼点，
		 * 没赢的角色弃置摸牌数两倍的牌。
		 */
		audio: 'ext:金枪鱼国战/audio/skill:2',
		trigger: { global: "drawAfter" },
		group: ["maguro_niju_reset"],
		filter(event, player) {
			// 必须是他人在摸牌阶段外摸牌
			if (event.player === player) return false;
			if (!event.num) return false;
			if (event.getParent("phaseDraw")?.player === event.player) return false;
			// 每回合限一次：用布尔标记，任意角色回合开始时由 reset 子技能清除
			if (player.storage.maguro_niju_used) return false;
			// 拼点双方都需要有手牌
			if (!player.countCards("h") || !event.player.countCards("h")) return false;
			// 本回合上一个摸牌者不能是本次摸牌者（globalHistory 每回合重置）
			const draws = game.getGlobalHistory("everything", evt => evt.name == "draw" && evt !== event);
			const lastDraw = draws[draws.length - 1];
			if (lastDraw && lastDraw.player === event.player) return false;
			return true;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2(event.skill, trigger.player))
				.forResult();
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			// 摸牌数直接从触发事件读取（cost 与 content 的 event 是不同对象）
			const drawNum = trigger.num || 1;
			// 标记本回合已使用
			player.storage.maguro_niju_used = true;

			// 拼点
			const result = await player.chooseToCompare(target).forResult();
			// 确定输家：平局则双方都没赢，都要执行弃牌
			const losers = [];
			if (result.tie) {
				losers.push(player, target);
			} else {
				losers.push(result.bool ? target : player);
			}

			for (const loser of losers) {
				const discardNum = Math.min(drawNum * 2, loser.countCards("h"));
				if (discardNum > 0) {
					await loser
						.chooseToDiscard(`逆拒：请弃置${discardNum}张牌`, [discardNum, discardNum], true)
						.set("ai", card => 6 - get.value(card))
						.set("forced", true);
				}
			}
		},
		ai: {
			check(event, player) {
				// 摸牌数越多，对方弃牌惩罚越重 → 越值得拼
				const num = event.num || 1;
				const myCards = player.getCards("h");
				if (!myCards.length) return 0;
				// 自己手牌最大点数越高越可能赢
				const maxPoint = Math.max(...myCards.map(c => get.number(c) || 0));
				let val = 0.5 + (maxPoint - 7) * 0.1 + num * 0.15;
				return Math.max(0, Math.min(1, val));
			},
		},
		subSkill: {
			// 每名角色回合开始时清除"本回合已发动"标记
			reset: {
				trigger: { global: "phaseBefore" },
				forced: true,
				silent: true,
				popup: false,
				priority: 1,
				content(event, trigger, player) {
					delete player.storage.maguro_niju_used;
				},
			},
		},
	},

	//刘繇 - 群疑
	// 效果：出牌阶段限一次，你可以令一名与你势力不同且已明确势力的角色
	// 本回合获得"逆拒"，然后若你有手牌，你需要将一张手牌当【远交近攻】对其使用。
	// 注：即使刘繇自己双暗，也已知晓自己的势力，可正常判断"不同势力"。
	maguro_qunyi: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		enable: "phaseUse",
		usable: 1,
		// 获取刘繇的真实势力（双暗时用 getGuozhanGroup 取真实势力）
		getTrueGroup(player) {
			if (player.group != "unknown") return player.group;
			if (typeof player.getGuozhanGroup == "function") return player.getGuozhanGroup(0);
			return player.group;
		},
		filter(event, player) {
			const myGroup = lib.skill.maguro_qunyi.getTrueGroup(player);
			// 存在与刘繇不同势力且已明确势力的角色
			return game.hasPlayer(current => {
				return current != player && current.group != "unknown" && current.group != myGroup;
			});
		},
		filterTarget(card, player, target) {
			const myGroup = lib.skill.maguro_qunyi.getTrueGroup(player);
			// 目标必须是已明确势力的不同势力角色（排除双暗将）
			return target != player && target.group != "unknown" && target.group != myGroup;
		},
		async content(event, trigger, player) {
			const target = event.targets[0];

			// 令目标本回合获得"逆拒"
			target.addTempSkill("maguro_niju", "roundStart");
			game.log(target, "本回合获得了", "#y【逆拒】");

			// 若刘繇有手牌，必须将一张手牌当【远交近攻】对其使用
			if (player.countCards("h")) {
				const result = await player
					.chooseCard("群疑：请选择一张手牌当【远交近攻】", "h")
					.set("ai", card => get.value(card))
					.set("forced", true)
					.forResult();
				if (result.bool && result.cards?.length) {
					const handCard = result.cards[0];
					await player.useCard({ name: "yuanjiao", isCard: true }, [handCard], target, false);
				}
			}
		},
		ai: {
			order: 7,
			result: {
				player(player) {
					// 无手牌则无法使用远交近攻
					if (!player.countCards("h")) return 0;
					return 1;
				},
				target(player, target) {
					// 远交近攻：目标摸1、刘繇摸3，收益可观
					// 但给目标逆拒有风险：目标手牌越少，逆拒威胁越小
					let val = 3;
					val -= target.countCards("h") * 0.5;
					return val;
				},
			},
		},
	},

	//伍孚
	// 怀刃：当你需要使用一张基本牌时（同傲才时机），若你手牌中有装备牌且对应装备栏空置，
	// 你可以将一张装备牌直接置入装备栏，视为使用该基本牌（无次数限制）。
	// 此牌结算后，你本回合接下来回复体力时，取消之。
	maguro_huairen: {
		audio: 'ext:金枪鱼国战/audio/skill:2',
		enable: ["chooseToUse", "chooseToRespond"],
		// 无距离限制
		mod: {
			targetInRange(card) {
				if (card.storage?.maguro_huairen) return true;
			},
		},
		hiddenCard(player, name) {
			if (get.type(name) != "basic") return false;
			return player.countCards("h", card => get.type(card) == "equip" && !player.getEquip(get.subtype(card))) > 0;
		},
		filter(event, player) {
			console.log('[怀刃] filter 被调用 event.name=', event?.name, 'event.maguro_huairen=', event?.maguro_huairen);
			if (event.maguro_huairen) return false;
			const hasEquip = player.countCards("h", card => get.type(card) == "equip" && !player.getEquip(get.subtype(card)));
			if (!hasEquip) return false;
			// 只用 cardEnabled 检查，跳过 cardUsable 次数检查
			return lib.inpile.some(name => {
				return get.type(name) == "basic" && lib.filter.cardEnabled(get.autoViewAs({ name }, "unsure"), player, event);
			});
		},
		async content(event, trigger, player) {
			console.log('[怀刃] ===== content 开始 =====');
			const evt = event.getParent(2); // chooseToUse / chooseToRespond
			console.log('[怀刃] content: evt.name=', evt?.name);
			// 标记已触发，防止重入（傲才同款：set + 直接属性双保险）
			evt.set("maguro_huairen", true);
			evt.maguro_huairen = true;

			// 选择一张可置入空置装备栏的装备牌
			const equipResult = await player
				.chooseCard("怀刃：请选择一张装备牌", (card, player) => {
					return get.type(card) == "equip" && !player.getEquip(get.subtype(card));
				})
				.set("ai", card => get.value(card))
				.set("cancel", true)
				.forResult();

			if (!equipResult.bool) {
				console.log('[怀刃] content: 取消装备选择');
				evt.goto(0);
				return;
			}

			const equipCard = equipResult.cards[0];
			console.log('[怀刃] content: 选中装备=', equipCard?.name);
			// 直接置入装备栏（不是 useCard，是直接 equip）
			await player.equip(equipCard);
			console.log('[怀刃] content: 装备后位置=', get.position(equipCard));

			// 确定可视为的基本牌（按优先级）
			let basicName;
			for (const name of ["sha", "shan", "tao", "jiu"]) {
				if (evt.filterCard({ name, isCard: true }, evt.player, evt)) {
					basicName = name;
					break;
				}
			}
			console.log('[怀刃] content: 确定基本牌=', basicName);
			if (!basicName) return;

			// 直接设置结果（傲才 chooseToRespond 同款手法）
			const card = { name: basicName, isCard: true, storage: { maguro_huairen: true } };
			delete evt.result.used;
			delete evt.result.skill;
			evt.result.card = card;
			evt.result.cards = [];
			evt.addCount = false;
			evt.redo();
			console.log('[怀刃] ===== content 结束, evt.result.card.name=', evt.result?.card?.name);
		},
		group: "maguro_huairen_blockadd",
		ai: {
			order: 6,
			result: { player: 1 },
		},
		subSkill: {
			// 此牌结算后，本回合接下来不能回复体力
			blockadd: {
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.card.storage?.maguro_huairen;
				},
				forced: true,
				content(event, trigger, player) {
					player.addTempSkill("maguro_huairen_block", "phaseBefore");
				},
			},
			block: {
				charlotte: true,
				mark: true,
				intro: { content: "本回合不能回复体力" },
				trigger: { player: "recoverBefore" },
				forced: true,
				firstDo: true,
				content() {
					trigger.cancel();
				},
				ai: {
					effect: {
						target(card, player, target) {
							if (get.tag(card, "recover")) return "zeroplayertarget";
						},
					},
				},
			},
		},
	},

	// 
	
};
export default skill;
