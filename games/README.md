# 给 3 岁孩子的小游戏

三个单文件网页小游戏，用手机或平板的浏览器就能玩。没有广告，不需要登录，也不需要识字。

| 游戏 | 文件 | 在线版 |
| --- | --- | --- |
| 小小工地 | `xiaoxiao-gongdi/index.html` | https://claude.ai/artifact/SBnm1EVCM4sURD3zU6UGRt |
| 变变车 | `bianbianche/index.html` | https://claude.ai/artifact/7EKQtqLHkmpSZHAUBH7qxe |
| 变变车 2D（横版） | `bianbianche-2d/index.html` | https://claude.ai/artifact/45aKDfojomEubA1vLmptrA |

路线图：https://claude.ai/artifact/QNBNF7CggQPjvDZxg4FYZt

## 小小工地

- 两个工地：**修马路**（挖掘机 → 翻斗车 → 压路机）和**盖房子**（挖掘机 → 搅拌车 → 用塔吊拖墙、拖屋顶）
- 我的车库：通关后收集工程车，点一下会念出它是做什么的
- 家长设置（长按齿轮 3 秒）：音效、语音、简单模式（拖动改成点一下）、玩够了提醒
- 没有失败：点错车只会有一个小动画；墙放偏了留在原地，放偏 3 次或点 5 次，塔吊会来帮忙
- `i18n/strings.json`：68 条文字的中、英、日、西四种语言版本，经过儿童用语检查，**还没有接进游戏**

## 变变车

- 3D 画面（three.js r128），镜头跟在车后
- **100 关**，8 种地图风格（草原、沙漠、雪地、海边、森林、秋天、黄昏、糖果乐园）；关卡由 4 个 agent 按 `levels/SPEC.md` 分段设计（`levels/levels_*.json`），已嵌入 `index.html` 的 `LEVELS`
- 路上会出现小河、小木桥、沙地、高山，**车不对就过不去**，要换成小船、自行车、大轮车或飞机
- 一辆橙色"小伙伴车"一起开，不比输赢（可在设置里关掉）
- 背景音乐由程序实时合成；合成音效默认关闭；语音提示默认开启

## 变变车 2D（横版）

- 同样的 100 关、同样的规则和语音，画面改成侧面横版（Canvas 2D，单文件，离线可玩，不加载外部脚本）
- 每一关的路线由关卡号生成：山的高矮和形状、河宽、桥长、沙丘泥坑、背景和路边的小房子小动物都不一样（`tests/tdistinct.js` 检查）
- 高山又高又有雪顶，只有飞机能飞过去；车停下时头顶会冒出一个"想一想"气泡，画着该换的车
- 进度和设置单独保存（`bianbianche2d-v1`），和 3D 版互不影响

```bash
cd bianbianche-2d/tests
node tlv.js; node tnever.js; node tmtn.js; node tend.js; node tclip.js; node tsfx.js
node tdistinct.js      # 100 关两两比较，太像就 FAIL；--same-seed 用来确认测试能抓到问题
node teval.js          # 三种屏幕的截图，评分写在 tests/EVAL.md
```

## 测试

测试用 Playwright 把游戏从头玩一遍，并检查已经修好的 bug 不会再出现。

```bash
# 小小工地（在 tests 目录里运行）
cd xiaoxiao-gongdi/tests
for t in t t2 t3 t4 t5 t6 t7 t8 t10 t11; do node $t.js; done
node h61/t_rot.js
node h81/p5.js

# 变变车：先准备一份本地 three.js（测试时代替网上的那份）
cd bianbianche/tests
npm pack three@0.128.0 && mkdir -p three && tar -xzf three-0.128.0.tgz -C three
node t3d.js follow     # 跟着提示换车，应该开到终点
node t3d.js never      # 一直不换车，应该卡在第一个关口
node tmtn.js           # 高山：不换飞机过不去，换了就能飞过去
node tmusic.js         # 背景音乐在播放，合成音效默认关闭
node tlv.js 1,20,100   # 从选关界面玩指定关卡到终点
node tspeed.js         # 每辆车速度不同：自行车最慢，赛车和飞机最快
node tsim.js           # 不开浏览器，100 关全跑一遍：停在关口前、飞机飞过每座山
```

每条结果以 `PASS` 或 `FAIL` 开头。测试会在当前目录生成截图，这些截图不会提交到仓库。
