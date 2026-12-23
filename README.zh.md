# ![PCAG · 预测控制与自适应几何 · 二次目标上的 45 条动量轨迹](docs/figures/momentum.svg)

**[项目官网](https://pcag-lab.org/zh/)** · [English](README.md) · [成果](#代表成果) · [六个方向](#研究框架) · [实验](#缩放实验) · [成本](#训练成本) · [复核](#复核方法) · [合作](#开放问题与合作)

**PCAG（预测控制与自适应几何）** 旨在为神经网络优化动力学建立统一的几何与信息论框架。

我们把优化器看成有记忆的动力系统。一次更新改变**参数空间**中的位置，却可能留在同一个**表示等价类**里，因而暂时不改变**函数空间**中的预测。对称性、几何、记忆和可观测性如何共同决定未来的学习轨迹？在给定的信息和计算预算下，如何选出更好的轨迹？

<details>
<summary><strong>Research statement · 英文研究摘要</strong></summary>

Our PCAG research project aims to develop a unified geometric and information-theoretic framework for neural optimization dynamics. We model optimizers as stateful dynamical systems evolving across parameter spaces, equivalence classes of network representations, and function spaces under finite information and computational constraints. The central challenge is to characterize how symmetry, geometry, internal memory, and observability jointly determine learning trajectories, and to derive principled mechanisms for selecting more effective trajectories. Our approach integrates quotient geometry and equivariant state transport, time-dependent operators in function space, information-theoretic lower bounds on optimizer memory, Hilbert-space representations of probability, spectral analysis of complex-valued dynamics, and geometry-aware feedback control. A completed 240-run controlled experiment on function-preserving parameter rescaling provides an empirical starting point. We seek to extend this evidence into rigorous theorems, falsifiable conjectures, counterexamples, and reproducible algorithms evaluated against established optimizers under matched computational budgets.

</details>

## 代表成果

更新于 2026 年 12 月 23 日。两项训练实验分别测量峰值显存和达到同一验证目标的时间。我们也从数学上研究了预测未来更新至少要保留多少历史信息。

### Transformer 峰值显存减少

**1.240 GiB**

在词级 Transformer 上，融合交叉熵并复用输出缓冲区存放梯度。相对原生全宽交叉熵，分配峰值降低 64.93%，达标时间缩短 49.76%–51.42%。五个种子共 40 个验证点的损失全部相同。

[对比不同输出层实现](REPRODUCIBILITY.md#word-level-transformer)

### 合成 MLP 峰值显存减少

**0.462 GiB**

在批量 2,048 的稠密 MLP 中，反向传播时即时更新权重，两矩合计占 32 位。相对融合 AdamW，分配峰值降低 24.91%，达标时间缩短 8.73%–10.49%。30 个验证点中有 8 个损失升高，均在 0.001 纳特的容差内。

[查看质量变化和对照](REPRODUCIBILITY.md#dense-mlp)

### 预测两步更新的最少信息量

**27 位**

在指定的标量 AdamW 历史集合上，看到未来两个梯度前只发一次消息，要让两步权重预测误差都不超过 10⁻⁶，恰需 27 位。实际训练用的是另一种逐步更新的编码。

[查看定理条件与上下界](EVIDENCE.md#adamw-memory-staircase)

## 研究框架

研究从 [240 次保持函数不变的参数缩放实验](#缩放实验)出发。下面六个方向都指向同一个问题，怎样在相同的计算预算下选择更有效的学习轨迹？

### 01　等价参数流形与优化轨迹的共轭

**微分几何 · 群作用**　设群 G 作用于参数空间 Θ 且保持网络函数不变。怎样同步变换优化器状态，让训练动力学能在商空间 Θ/G 上定义？

**条件结论**　[可逆线性换坐标的 Momentum 推导](EVIDENCE.md#conjugacy)表明，同步变换梯度型动量和预条件矩阵，可以逐步复原参考轨迹。若完整更新共轭且函数保持不变，每一步预测都相同。[仅搬运动量](EVIDENCE.md#conjugacy)可能失效。在一个七路径构造中，用 5 位选择缩放和 4 位的最坏平方误差相同，[6 位才有严格改善](EVIDENCE.md#conjugacy)。

**我们猜想**，只保持干预当下的函数，主动选择改变后续更新的等价表示，可以在相同预算下优于逐层调过学习率的对照。

### 02　优化器状态的信息下界

**信息论 · 动力系统 · 可观测性**　给定参数、梯度和有限维历史，哪些未来轨迹仍无法区分？允许预测误差后，最少需要保留多少信息？

**反例与下界**　[两条可达的动量历史](EVIDENCE.md#state-and-observation)有相同的当前参数、梯度、输出和动量绝对值，却要求不同的最优缩放。对这对历史，补一位符号即可选对。[另一个 Adam 下界](EVIDENCE.md#state-and-observation)表明，两步梯度可在全空间独立变化时，即使已知一阶矩，精确恢复二阶矩仍可能需要与参数等维的连续编码。在[两步标量预测问题](EVIDENCE.md#adamw-memory-staircase)中，容差从 10⁻⁶ 连续减半两次，最少位数从 27 升到 29、31。

**我们猜想**，[四步二元目标下的编码差距](EVIDENCE.md#state-and-observation)在更长时窗内仍可保持。给定容差，选对动作可能比恢复全部读数需要更少信息。

### 03　参数空间到函数空间的时变算子理论

**泛函分析 · 算子理论**　从 K<sub>t</sub> = J<sub>t</sub> P<sub>t</sub> J<sub>t</sub><sup>⊤</sup> 出发，研究过去的梯度如何经 Momentum 或 Adam 影响今天的函数更新。J<sub>t</sub> 是输出对参数的雅可比矩阵，P<sub>t</sub> 是当步预条件矩阵。

**解析边界**　[跨时核推导与勘误](EVIDENCE.md#time-dependent-operators)给出零初始动量的精确历史展开。当前雅可比一般只给出非线性输出的一阶变化。跨越 ReLU 折点时，有限步变化要沿路径分段计算。在[二次损失的反馈反例](EVIDENCE.md#when-gradients-depend-on-the-model)中，不足 3.47 × 10⁻⁸ 的权重差，经下一次更新就超过了 0.0015。

**我们猜想**，在雅可比漂移与历史尾项都可控的区间内，截断跨时算子能给出可计算的预测误差界，并比瞬时核更早识别不稳定的更新。

### 04　概率振幅、Hilbert 几何与优化动力学

**信息几何 · 泛函分析**　从 ψ = √p · e<sup>iφ</sup> 出发，考察 Fisher 度量、Fubini–Study 度量、密度算子与规范自由度。哪些相位信息真正可观测？

**度量恒等式**　在固定正支撑和射线角归一化下，[Fubini–Study 线元的平方](EVIDENCE.md#hilbert-geometry)等于 Fisher–Rao 线元平方的四分之一加上相位微分的加权方差。[只读实部](EVIDENCE.md#hilbert-geometry)仍可能分不清共轭相位。一次反向传播的对照显示，[改用 √p 编码](EVIDENCE.md#hilbert-geometry)在 8 位下减小了梯度误差，在 BF16 下却增大了误差。

**我们猜想**，当相对相位可辨识时，加入相位一致性约束能提高损失变化的预测精度。对照是容量与读出成本相同的无约束双实通道模型。

### 05　复数动量与优化器的谱动力学

**复分析 · 谱理论 · 控制论**　极点、相位和阻尼如何影响振荡记忆？谱半径预测的长期行为，与非正规算子的短期放大能相差多远？

**反例**　[两个固定递推](EVIDENCE.md#spectral-dynamics)的谱半径均为 1/√2，交替执行却会发散。这里的复数递推也可用[两个实通道](EVIDENCE.md#spectral-dynamics)精确表示，比较时必须计入两个通道的成本。在相同的欧氏误差容限下，两个同谱系统预测两次读数却分别[需要 1 位与 8 位](EVIDENCE.md#spectral-dynamics)。

**我们猜想**，在具有持续旋转分量的梯度场上，控制瞬态放大的振荡记忆能比调优后的单缓冲实动量更快达到同一目标。

### 06　尺度–相位几何与等价类上的反馈控制

**图论 · 几何 · 变分法**　把等价表示之间的移动写成连续控制问题。在保持当前网络函数的约束下，能否用尺度与相位的耦合改变未来学习，并为选择给出最优性证书？

**条件定理**　在[加权相位图](EVIDENCE.md#feedback)上，逐边最优相位差能同时实现，当且仅当它们沿每条环路的有向和模 2π 为零。可分解权重且相位偏移为势差的完全图还有精确全局能量下界。这个结论只覆盖图上的能量。在另一个[双读出端控制问题](EVIDENCE.md#shared-information-and-tensor-geometry)中，改变尺度规则后，张量的三个展平秩不变，最低通信成本却发生了变化。

**我们猜想**，结合环路不变量和有限步损失的局部模型，可以筛出有可验证改善下界的控制动作。扣除观测和切换费用后，能否胜过固定策略仍待实测。

[数学说明](EVIDENCE.md) · [六个问题与原研究分支](EVIDENCE.md#research-tracks) · [D1 下的 E1 单位圆研究](EVIDENCE.md#state-and-observation)

## 缩放实验

**当前函数相同，训练轨迹为什么会分叉？**

在实验所用的 ReLU 网络中，把隐层的权重和偏置同乘一个正数，再把下一层的权重除以这个数。实数运算下，变换瞬间的输出保持不变。如果动量缓冲区沿用原值，下一次更新就可能打破这种等价。

<picture>
  <source media="(max-width: 640px)" srcset="docs/figures/rescaling-narrow.svg">
  <img alt="图 A 比较八个缩放量。图 B 中新种子的 30 对验证损失差全部小于零，平均差为 −0.023771。" src="docs/figures/rescaling.svg" width="100%">
</picture>

**A　探索**　[240 次运行](REPRODUCIBILITY.md#exploration)覆盖 8 个缩放量和 30 个配对种子。点为第 10,000 步验证交叉熵均值，误差线为各均值的 95% 区间。根据这批结果选定每次对数缩放量 −0.075。

**B　确认**　[120 次运行](REPRODUCIBILITY.md#confirmation)覆盖 4 组和 30 个新种子。预设主比较的验证交叉熵从 **2.134703 降至 2.110932**，30 对均下降。图中按差值排序，蓝线为配对平均差 −0.023771，色带为 95% 区间 [−0.027694, −0.019848]。

两轮使用相同验证文本。这项证据支持固定步数下的改进，等时间收益仍待验证。[协议与统计复核](REPRODUCIBILITY.md#paired-interval) · [封面公式与图表来源](REPRODUCIBILITY.md#cover)

## 训练成本

在同一质量目标下，能否减少 GPU 计算、加快优化器更新、降低峰值显存？我们分别核对可消去的运算、实测耗时和达到目标所需的步数。

### 大批量训练

Transformer 的主要节省来自输出层。MLP 的显存收益主要来自减少优化器两矩的存储位数。**已有融合交叉熵时，单独复用缓冲区没有稳定提速。已有即时更新时，单独压缩两矩也没有稳定提速。**

| 同一负载内的配对对照 | 分配峰值降低 | 达标节时，正序 / 反序 |
|---|---:|---:|
| Transformer · 全宽交叉熵 → 融合并原位写回 | 1.24017 GiB | 49.76% / 51.42% |
| Transformer · 1,024 行分块 → 融合并原位写回 | 0.08399 GiB | 49.78% / 51.19% |
| Transformer · 融合且另存梯度 → 原位写回 | 0.24023 GiB | −0.96% / 2.95% |
| MLP · 融合 AdamW → 反向时即时更新 | 0.08643 GiB | 6.43% / 9.78% |
| MLP · 融合 AdamW → 即时更新并将两矩压到 32 位 | 0.46192 GiB | 10.49% / 8.73% |
| MLP · 全状态即时更新 → 再压缩两矩 | 0.37549 GiB | 4.34% / −1.16% |

每行用同一组五个种子，按正反两种顺序运行。节时为负表示更慢。计时包含训练、验证与同步。各行节省不能相加。

**质量边界**　Transformer 在第 12 步确认达标，其中一个种子在五条记录一致的路径上都于第 32 步再次超出阈值。合成 MLP 在第 16 步确认达标。压缩两矩后，验证损失最大增加 0.00059509 纳特。如果要求每个点都不升高，这一方案就不能通过。

[测量值与实验协议](REPRODUCIBILITY.md#large-batch-training) · [优化器信息下界](EVIDENCE.md#adamw-memory-staircase) · [算术复核](REPRODUCIBILITY.md#public-checks)

### 早期对照

**Transformer 实测**　我们在固定硬件配置下，使用字符级文本语料训练 Transformer。每次更新处理 16,384 个位置，所有位置都参与监督。三个留出种子都在第 48 步确认达标。各配置内验证曲线一致，抽查的参数、梯度和优化器两矩指纹一致。

| 微批与直接对照 | 张量峰值降低 | 达标 GPU 时间 |
|---|---:|---:|
| 单批，原图 → 合并写回 | 48 MiB | 缩短 15.27%–15.33% |
| 单批，原图 → 合并写回并重算 | 96 MiB | 缩短 10.41%–10.99% |
| 单批，合并写回 → 再加重算 | 48 MiB | **增加 6.68%–6.82%** |
| 四个微批，合并写回 → 再加重算 | 13.32 MiB | 缩短 2.47%–2.79% |

合并写回把旋转位置编码的反向结果直接写进投影梯度。重算只重新求 GELU 的输出。**同一个改动，微批大小不同，时间收益就会变号。** 各行独立配对，不能相加。百分比来自正反两种执行顺序。计时包含训练和验证，排除一次性编译、建图和预热。峰值按单条路径的已分配张量计。

[实验协议](REPRODUCIBILITY.md#transformer-protocol) · [时间与峰值](REPRODUCIBILITY.md#timing-and-memory) · [质量核对](REPRODUCIBILITY.md#quality-checks)

**优化器实测**　在[多层感知机基准测试](REPRODUCIBILITY.md#optimizer-updates)中，批量 512 时，复用共同的 AdamW 时钟和偏差修正，相对 PyTorch 2.11 融合实现，已建图的达标训练段节时 10.02%–11.61%。同轮字符模型的优化器单项节时约 60%，整段训练未稳定节时 5%。

**未通过的对照**　[另一组图像分类实验](REPRODUCIBILITY.md#negative-results)删掉 73 个冗余输入方向，AdamW 总用时却增加 4.43%。[整块重算](REPRODUCIBILITY.md#negative-results)在单批 16,384 个位置时降低约一半峰值，达标时间增加 22.30%–23.60%。

<details>
<summary><strong>更多数学结果 · 状态辨识、反向响应与精确编码</strong></summary>

- **手写证明**　[标量 Adam 辨识](EVIDENCE.md#identification)允许每次从相同状态副本出发，指定梯度并精确读取更新后的权重。对任意两矩，时钟已知时最坏恰需 2 次自适应探测，时钟有至少两种有限候选时恰需 3 次。单条不可复位的训练轨迹不满足前提。
- **条件证明与有限穷举**　[BF16 GELU 反向](EVIDENCE.md#backward-responses)在已保留输出、要应对任意有限 BF16 上游梯度时，受测 CUDA 实现最多有 182 种必须区分的反向响应，最坏需额外 8 位。[不保留输出时](EVIDENCE.md#backward-responses)，联合记录仍需 16 位。
- **编码下界与构造**　[两个 BF16 数宽化后做一次 FP32 加法](EVIDENCE.md#exact-coding)，在指定舍入条件下可产生 142,800,896 个有限结果字。五个独立结果的定长编码恰需 17 字节，常规存放为 20 字节。[编码与解码的成本](EVIDENCE.md#exact-coding)尚未计入训练。

</details>

## 相关文献

- **对称性与状态**　[Path-SGD](https://arxiv.org/abs/1506.02617) · [利用参数对称性优化](https://arxiv.org/abs/2305.13404) · [Adam](https://arxiv.org/abs/1412.6980)
- **函数与观测**　[神经切线核](https://arxiv.org/abs/1806.07572) · [极化与相位恢复](https://arxiv.org/abs/1210.7752) · [角同步](https://arxiv.org/abs/0905.3174)
- **谱与控制**　[Complex Momentum](https://proceedings.mlr.press/v151/lorraine22a.html) · [瞬态放大](https://arxiv.org/abs/2103.08017) · [用控制理论分析优化算法](https://arxiv.org/abs/1408.3595)
- **信息共享**　[算术张量几何](https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L219-L269) · [两个读出端的例子](EVIDENCE.md#shared-information-and-tensor-geometry)
- **计算与存储**　[Checkmate](https://arxiv.org/abs/1910.02653) · [选择性重算](https://arxiv.org/abs/2205.05198) · [FlashAttention 原位旋转](https://github.com/Dao-AILab/flash-attention/blob/main/flash_attn/layers/rotary.py)
- **输出层计算**　[Liger Kernel](https://arxiv.org/abs/2410.10989) · [Cut Cross-Entropy](https://arxiv.org/abs/2411.09009)
- **优化器存储**　[AdamW](https://arxiv.org/abs/1711.05101) · [在反向传播中执行更新](https://docs.pytorch.org/tutorials/intermediate/optimizer_step_in_backward_tutorial.html) · [8 位优化器](https://arxiv.org/abs/2110.02861) · [ReAdam](https://arxiv.org/abs/2612.29311)

[断言与反例](EVIDENCE.md) · [实测结果和适用范围](REPRODUCIBILITY.md)

## 复核方法

[公开复核](REPRODUCIBILITY.md#public-checks)可用 Python 标准库复算报告中的算术与部分下界。[复现说明](REPRODUCIBILITY.md#archive)列出完整复核所需的归档版本、原命令与访问条件。研究代码与运行记录另行保存。

## 开放问题与合作

1. **状态搬运**　保持函数不变的重缩放，能否在新语料上优于按层调过学习率的同预算对照？
2. **峰值显存**　序列更长、层数更多时，能否在已有高效输出层的基础上同时降低峰值、加快训练并保持验证质量？
3. **反馈价值**　扣除观测成本后，读当前状态是否优于提前排好的切换计划？[已有配对实验](EVIDENCE.md#feedback)尚未显示稳定优势。
4. **优化器状态**　当模型自己改变下一步梯度时，[两步预测的位数界](EVIDENCE.md#adamw-memory-staircase)能否指导逐步重复量化？

欢迎提供反例、独立复算或同预算对照。研究联系 [research@pcag-lab.org](mailto:research@pcag-lab.org) · [开放议题](https://github.com/maomuxz/PCAG-Transformer/issues)

---

[早期工作](REPRODUCIBILITY.md#archive)中的 PCAG 指逐坐标自适应梯度（Per-Coordinate Adaptive Gradient）。归档实现沿用 `PCAG-Transformer` 和原实验编号。早期重缩放实验 E1 与后来的单位圆分支分属不同研究记录。
