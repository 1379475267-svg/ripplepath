<p align="center">
  <img src="src/mark.svg" width="72" height="72" alt="涟途的山与河流图标">
</p>

<h1 align="center">涟途 · RipplePath</h1>

<p align="center">
  <strong>每个格子只能看见四个邻居。它们能一起找到穿过群岛的最短路吗？</strong>
</p>
<p align="center">
  一个可以在浏览器里画地图、训练神经元胞、回放信号传播的离线实验室。
</p>
<p align="center">
  <a href="https://github.com/1379475267-svg/ripplepath/releases/download/v1.0.0/RipplePath.html"><strong>下载单文件版</strong></a>
  &nbsp; · &nbsp;
  <a href="docs/demo.mp4"><strong>完整演示</strong></a>
  &nbsp; · &nbsp;
  <a href="docs/experiments.md">模型与复现</a>
  &nbsp; · &nbsp;
  <a href="docs/evaluation.json">测试数据</a>
</p>

<p align="center">
  <a href="docs/demo.mp4"><img src="docs/preview.gif" width="864" alt="涟途实录。信号越过群岛，神经元胞从零训练，切换异步模式后产生绕路，最后补齐海峡断桥。"></a>
  <br>
  <sub>实际操作录像 · 2 倍速预览　｜　<a href="https://github.com/1379475267-svg/ripplepath/releases/download/v1.0.0/RipplePath-demo.mp4">下载原速 MP4（31.6 秒，含中文字幕）</a></sub>
</p>

## 先把桥接上

下载 [RipplePath.html](https://github.com/1379475267-svg/ripplepath/releases/download/v1.0.0/RipplePath.html)，用 Chrome 或 Edge 打开。只需这一个文件，断网也能在本机训练。克隆仓库后也可以直接打开 [涟途.html](涟途.html)。

1. **试一座断桥。** 点击左上角的地图名，选「断桥海峡」。A 和 B 分居两岸，信号到不了对面。
2. **画三格木桥。** 用木桥笔刷补齐中间三格，橙色路线就会连通两岸。撤掉其中一格，再看结果怎么变。
3. **把时间倒回去。** 点「播放推演」或拖动时间条，观察信号在草地、松林和沙地上以不同的速度前进。

[![地图工坊实机截图，双湾群岛的橙色路线穿过北桥，代价为 61](docs/workshop.png)](docs/workshop.png)

<p align="center"><sub>双湾群岛 · 48 × 30 格　／　53 次移动　／　总计 61 点代价</sub></p>

## 让它当场学一次

回到「双湾群岛」，切到 **神经实验室 → 从零训练**。浏览器从随机初始权重开始，执行 240 次小批量更新。橙线来自当前网络，紫色虚线来自独立运行的 Dijkstra。

| 试一下 | 留意这里 |
| --- | --- |
| 暂停训练，点一格松林 | 用探针的左右箭头逐步查看 12 个记忆值，找出它在哪一拍被点亮。 |
| 关闭细胞记忆 | 看哪些地形还能传过信号，哪些位置停住了。 |
| 恢复默认，再开 72% 异步更新 | 这张图上的路线代价从 **61** 变成 **65**。信号第 **81** 拍才抵达，额外等待不计入地形代价。 |

[![神经实验室实机截图，现场训练曲线、单格探针、橙色神经路线与紫色最短路对照](docs/lab.png)](docs/lab.png)

<details>
<summary><strong>触屏布局与快捷键</strong> · 展开查看 390 像素宽的浏览器截图</summary>

<p align="center"><a href="docs/mobile.png"><img src="docs/mobile.png" width="315" alt="切回地图工坊后的窄屏布局，画布、地形画笔和结果纵向排列"></a></p>

截图来自浏览器的窄屏模拟。触屏可以单指涂画，桌面端可以拖动 A、B，右键涂回草地。

| 按键 | 操作 |
| --- | --- |
| <kbd>G</kbd> / <kbd>H</kbd> | 网格 / 到达时间场 |
| <kbd>F</kbd> / <kbd>Esc</kbd> | 放大 / 返回 |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Y</kbd> | 撤销 / 重做 |

PNG 保存当前画面，JSON 保存可编辑地图，CSV 导出路线坐标与逐格花费。浏览器尝试自动保存当前地图。换电脑请带上 JSON。现场训练权重和撤销记录只保留在当前页面。

</details>

## 301 个参数学到了什么

起点先亮。每个格子每一拍读取四个邻居的亮灭状态，把信号送进对应地形的输入通道。所有格子共享一个有 12 个记忆值的循环神经单元，输出达到阈值就点亮并持续广播。

模型从局部样本学习**要等多久才能点亮**。它看不到终点、坐标或全局时钟。程序再从 B 沿最早点亮的邻居回溯到 A。地形规则、不可通行区域和回溯方法由程序指定。Dijkstra 只负责对照，不会补写模型的路线。

### 160 张固定合成地图

137 张存在通路，23 张断路。下表的前两列结果都以 **137 张可达图**为分母，最后一列要求全图每一格的到达时间都与参考解一致。

| 模型设置 | 找到路线 | 最小代价 | 全场一致 / 160 |
| --- | ---: | ---: | ---: |
| 未训练 | 0 | 0 | 0 |
| 训练 30 步 | 137 | 97 | 0 |
| 训练 60 步 | 137 | 136 | 14 |
| **训练 1,800 步** | **137** | **137** | **160** |
| 完整训练后关闭记忆 | 45 | 34 | 0 |
| 完整训练后异步更新 72% | 137 | 69 | 0 |

最值得注意的是第 60 步。只看终点，137 道题已经答对 136 道。把地图上所有格子都查一遍，只有 14 张图完全正确。

默认同步模型在 23 张断路图上均未误报。计算同一批 160 张到达场，本机 CPU 上的批次中位数为 **51.7 ms**，桶队列 Dijkstra 为 **5.3 ms**。经典算法在这项计时中更快。结果仅适用于上述离散地图实验。

[查看完整实验与复现命令](docs/experiments.md) · [逐组结果](docs/evaluation.json) · [计时记录](docs/timing.json)

## 读源码

| 入口 | 可以看到什么 |
| --- | --- |
| [推理内核](src/core.js) | 信号传播、记忆更新、路线回溯与独立对照 |
| [浏览器训练](src/learn.js) · [Python 训练](lab/train.py) | 时间反向传播、难例回放与 Adam 更新 |
| [地图](src/maps.js) · [像素地形](src/art.js) | 五个可编辑预设与原生 Canvas 绘图 |
| [留出地图](tests/holdout.cjs) · [评估](tests/evaluate.cjs) | 独立参考解、逐格核对与消融实验 |

研究灵感来自 [Growing Neural Cellular Automata](https://distill.pub/2020/growing-ca/) 和 [Reasoning with Neural Cellular Automata](https://arxiv.org/abs/2609.36126)。本项目采用自行设计的简化规则和本地训练权重。Codex 参与了调研、实现和验证。
