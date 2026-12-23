# ![PCAG · Predictive Control and Adaptive Geometry · 45 quadratic momentum modes](docs/figures/momentum.svg)

**[Project website](https://pcag-lab.org/)** · [中文](README.zh.md) · [Results](#selected-results) · [Research](#research-framework) · [Study](#rescaling-study) · [Cost](#training-cost) · [Verify](#reproduction) · [Contact](#open-questions-and-collaboration)

**PCAG aims to develop a unified geometric and information-theoretic framework for neural optimization dynamics.**

A single update moves through **parameter space**. Different weights may belong to the same **equivalence class of representations**, and learning ultimately changes behavior in **function space**. Optimizers also carry memory. With information and compute budgets fixed, how can we use symmetry, geometry and observability to select better learning trajectories?

<details>
<summary><strong>Research statement</strong></summary>

Our PCAG research project aims to develop a unified geometric and information-theoretic framework for neural optimization dynamics. We model optimizers as stateful dynamical systems evolving across parameter spaces, equivalence classes of network representations, and function spaces under finite information and computational constraints. The central challenge is to characterize how symmetry, geometry, internal memory, and observability jointly determine learning trajectories, and to derive principled mechanisms for selecting more effective trajectories. Our approach integrates quotient geometry and equivariant state transport, time-dependent operators in function space, information-theoretic lower bounds on optimizer memory, Hilbert-space representations of probability, spectral analysis of complex-valued dynamics, and geometry-aware feedback control. A completed 240-run controlled experiment on function-preserving parameter rescaling provides an empirical starting point. We seek to extend this evidence into rigorous theorems, falsifiable conjectures, counterexamples, and reproducible algorithms evaluated against established optimizers under matched computational budgets.

</details>

## Selected results

Updated 23 December 2026. Two training studies measure peak GPU allocation and time to the same validation target. A separate mathematical result asks how much of the past an optimizer must remember.

### Transformer peak memory saved

**1.240 GiB**

On a word-level Transformer, fusing cross-entropy and reusing the logit buffer for gradients cut peak allocation by 64.93% versus full-width cross-entropy. Time to target fell by 49.76–51.42%. All 40 validation losses matched across five seeds.

[Compare output-layer baselines](REPRODUCIBILITY.md#word-level-transformer)

### Synthetic MLP peak memory saved

**0.462 GiB**

In a dense MLP at batch size 2,048, updating weights during backpropagation and storing both moments in 32 bits cut peak allocation by 24.91% versus fused AdamW. Time to target fell by 8.73–10.49%. Loss rose at 8 of 30 checks, within the 0.001-nat tolerance.

[Inspect the quality trade-off](REPRODUCIBILITY.md#dense-mlp)

### Minimum message for two updates

**27 bits**

For a specified family of scalar AdamW histories, 27 bits are necessary and sufficient to predict two weights within 10⁻⁶. The encoder sends one message before learning either future gradient. The training study uses a different code.

[See the assumptions and bounds](EVIDENCE.md#adamw-memory-staircase)

## Research framework

Our [240-run rescaling study](#rescaling-study) motivates six questions about selecting more effective trajectories at matched computational budgets.

### 01　Equivalent parameter manifolds and conjugate optimization trajectories

**Differential geometry · Group actions**　Let a group G act on parameter space Θ while preserving the network function. How must optimizer state transform for the dynamics to descend to the quotient Θ/G?

**Conditional result.** Under an [invertible linear change of coordinates](EVIDENCE.md#conjugacy), transporting both the momentum covector and the preconditioner can reproduce the reference trajectory. Function-preserving conjugacy of the full update implies identical predictions at every step. [Transporting only momentum](EVIDENCE.md#conjugacy) can fail. In a seven-path example, five bits select no better rescaling than four under worst-case squared error. [Six bits improve it](EVIDENCE.md#conjugacy).

**We conjecture** that preserving the function only at intervention time and choosing a representative that changes future updates can outperform tuned layer-wise learning rates at matched cost.

### 02　Information lower bounds on optimizer state

**Information theory · Dynamical systems · Observability**　Which future trajectories remain indistinguishable given current parameters, gradients and a finite-dimensional history? How does prediction tolerance change the required memory?

**Counterexample and bound.** [Two reachable histories](EVIDENCE.md#state-and-observation) agree on weights, gradient, output and momentum magnitudes but require different optimal rescalings. One sign bit resolves this pair. A [separate Adam bound](EVIDENCE.md#state-and-observation) shows that with two freely varying full-dimensional gradients, exact second-moment recovery can require a continuous code as large as the parameter vector even given the first moment. For a [two-step scalar prediction problem](EVIDENCE.md#adamw-memory-staircase), the minimum rises from 27 to 29 to 31 bits as the error limit halves twice from 10⁻⁶.

**We conjecture** that the [four-step coding gap for binary targets](EVIDENCE.md#state-and-observation) persists at longer horizons. Choosing an action within tolerance may require fewer bits than recovering all readouts.

### 03　Time-dependent operators from parameter space to function space

**Functional analysis · Operator theory**　Starting from K<sub>t</sub> = J<sub>t</sub> P<sub>t</sub> J<sub>t</sub><sup>⊤</sup>, how do past gradients in Momentum and Adam shape the current function update? Here J<sub>t</sub> is the output Jacobian and P<sub>t</sub> is the current preconditioner.

**Analytic limit.** The [cross-time expansion and corrections](EVIDENCE.md#time-dependent-operators) give an exact momentum history sum in parameter space for a zero initial buffer. The current Jacobian generally gives only a first-order change in nonlinear outputs. A finite step crossing ReLU boundaries requires piecewise integration. In a [quadratic feedback example](EVIDENCE.md#when-gradients-depend-on-the-model), a weight difference below 3.47 × 10⁻⁸ grew past 0.0015 in one more update.

**We conjecture** that when Jacobian drift and the discarded history tail are controlled, a truncated cross-time operator can bound prediction error and flag instability sooner than the instantaneous kernel.

### 04　Probability amplitudes, Hilbert geometry and optimization dynamics

**Information geometry · Functional analysis**　With ψ = √p · e<sup>iφ</sup>, how do the Fisher and Fubini–Study metrics, density operators and gauge freedom determine which phases are observable?

**Metric identity.** On fixed positive support with the ray-angle convention, the [squared Fubini–Study line element](EVIDENCE.md#hilbert-geometry) is one quarter of its Fisher–Rao counterpart plus the weighted variance of phase differentials. [Real-only measurements](EVIDENCE.md#hilbert-geometry) can leave conjugate phases indistinguishable. In one backward pass, [encoding √p](EVIDENCE.md#hilbert-geometry) reduced gradient error at eight bits and increased it in BF16.

**We conjecture** that, on tasks with identifiable relative phases, a phase-consistency constraint improves loss-change prediction over an unconstrained two-real-channel model at equal capacity and readout cost.

### 05　Complex momentum and spectral dynamics

**Complex analysis · Spectral theory · Control theory**　How do poles, phase and damping shape oscillatory memory? How large can nonnormal transient amplification be when the asymptotic spectrum predicts decay?

**Counterexample.** [Two fixed recurrences](EVIDENCE.md#spectral-dynamics) each have spectral radius 1/√2, yet their alternating product diverges. The complex momentum rule has an [exact two-real-channel realization](EVIDENCE.md#spectral-dynamics). Its cost includes both channels. Two systems with identical eigenvalues can require [one or eight bits](EVIDENCE.md#spectral-dynamics) to predict a pair of observations at the same Euclidean tolerance.

**We conjecture** that on gradient fields with sustained rotation, oscillatory memory with controlled transient growth can reach a target sooner than tuned single-buffer real momentum.

### 06　Scale–phase geometry and feedback control on equivalence classes

**Graph theory · Geometry · Calculus of variations**　Treat motion among equivalent representations as constrained continuous control. Can scale and phase change future learning while preserving the present function, with a certificate of optimality?

**Conditional theorem.** On a [weighted phase graph](EVIDENCE.md#feedback), edgewise optimal differences are simultaneously attainable exactly when their oriented sum vanishes modulo 2π on every cycle. Complete graphs with factorable weights and potential-difference offsets admit an exact global energy bound. This result concerns graph energy alone. For a separate [two-reader control problem](EVIDENCE.md#shared-information-and-tensor-geometry), changing the scale rule changed the least communication cost even at identical tensor flattening ranks.

**We conjecture** that combining cycle invariants with a local model of finite-horizon loss can identify actions with a certified improvement bound. Whether these beat a fixed policy after observation and switching costs remains open.

[Mathematical notes](EVIDENCE.md) · [Research tracks](EVIDENCE.md#research-tracks) · [Unit-circle observations](EVIDENCE.md#state-and-observation)

## Rescaling study

**Same function, different trajectories.**

In the ReLU network used in this study, multiply the hidden layer's weights and bias by a positive constant and divide the next layer's weights by the same constant. In real arithmetic the current function is unchanged. Leave momentum untouched, however, and the next update can break the equivalence.

<picture>
  <source media="(max-width: 640px)" srcset="docs/figures/rescaling-narrow.svg">
  <img alt="A compares eight rescaling levels. In B, all 30 new seed pairs have lower validation loss under the chosen intervention. The mean difference is −0.023771." src="docs/figures/rescaling.svg" width="100%">
</picture>

**A　Exploration.** [240 runs](REPRODUCIBILITY.md#exploration) covered eight scales and 30 paired seeds. Points show mean validation cross-entropy at step 10,000, with individual 95% intervals. We selected a log scale of −0.075 per intervention on this grid.

**B　Confirmation.** [120 runs](REPRODUCIBILITY.md#confirmation) covered four conditions and 30 new seeds. In the prespecified comparison, mean validation cross-entropy fell from **2.134703 to 2.110932**, with a decrease in all 30 pairs. Points are ordered by difference. The blue line marks the paired mean of −0.023771 and the band its 95% interval of [−0.027694, −0.019848].

Both studies used the same validation text. The gain is at a fixed update count. Equal-time performance remains open. [Protocol audit](REPRODUCIBILITY.md#paired-interval) · [Cover equation and figure sources](REPRODUCIBILITY.md#cover)

## Training cost

Can we reduce GPU work, accelerate optimizer updates and lower peak memory at matched quality? We report arithmetic savings, elapsed time and updates to target separately.

### Large-batch training

On the Transformer, the largest saving came from the output layer. In the MLP, storing fewer bits for the optimizer moments accounted for most of the memory saving. **Buffer reuse alone did not consistently accelerate fused cross-entropy. Compressing moments alone did not consistently accelerate an optimizer already running during backpropagation.**

| Paired change | Peak saved | Time saved, forward / reverse |
|---|---:|---:|
| Transformer · full cross-entropy → fused in-place | 1.24017 GiB | 49.76% / 51.42% |
| Transformer · 1,024-row blocks → fused in-place | 0.08399 GiB | 49.78% / 51.19% |
| Transformer · fused, separate gradient → in-place | 0.24023 GiB | −0.96% / 2.95% |
| MLP · fused AdamW → update during backward | 0.08643 GiB | 6.43% / 9.78% |
| MLP · fused AdamW → update during backward + 32-bit state | 0.46192 GiB | 10.49% / 8.73% |
| MLP · update during backward → also compress moments | 0.37549 GiB | 4.34% / −1.16% |

Each row compares the same five seeds in two orders. A negative value means a longer wait for the validation target. The times include training, validation and synchronization. Savings across rows cannot be added.

**Quality.** Transformer runs confirmed the target at step 12. One seed went back above the threshold at step 32 on all five matching paths. The synthetic MLP confirmed at step 16. Compressing its moments raised validation loss by up to 0.00059509 nats. Requiring zero deterioration would rule out this version.

[Measurements and protocol](REPRODUCIBILITY.md#large-batch-training) · [Optimizer memory bounds](EVIDENCE.md#adamw-memory-staircase) · [Arithmetic checks](REPRODUCIBILITY.md#public-checks)

### Earlier comparisons

**Transformer benchmark.** We trained a Transformer on a character-level text corpus under a fixed hardware configuration. Each update covered 16,384 positions, all supervised. All three held-out seeds confirmed the validation target at update 48. Within each configuration the validation curves and sampled fingerprints of weights, gradients and both optimizer moments matched.

| Direct paired comparison | Peak saved | GPU time to target |
|---|---:|---:|
| One microbatch, original → packed | 48 MiB | 15.27–15.33% less |
| One microbatch, original → packed + replay | 96 MiB | 10.41–10.99% less |
| One microbatch, packed → add replay | 48 MiB | **6.68–6.82% more** |
| Four microbatches, packed → add replay | 13.32 MiB | 2.47–2.79% less |

The packed path writes rotary adjoints directly into the projection gradient. Replay recomputes only the pointwise GELU output. **The time effect of replay changed sign with microbatch size.** Each row has its own paired reference. Percentages span two execution orders. Timing includes training and validation after compilation, graph capture and warm-up. Peaks measure allocated tensor memory for one path at a time.

[Protocol](REPRODUCIBILITY.md#transformer-protocol) · [Paired timings](REPRODUCIBILITY.md#timing-and-memory) · [Quality checks](REPRODUCIBILITY.md#quality-checks)

**Optimizer updates.** On an [MLP benchmark](REPRODUCIBILITY.md#optimizer-updates) at batch size 512, sharing AdamW's clock and bias corrections reduced warm time to target by 10.02–11.61% against PyTorch 2.11 fused AdamW. On the character model in the same study, the optimizer alone saved about 60% but end-to-end savings did not consistently reach 5%.

**Negative results.** Removing 73 redundant input directions in a [separate image classification study](REPRODUCIBILITY.md#negative-results) increased total AdamW training time by 4.43%. [Block recomputation](REPRODUCIBILITY.md#negative-results) roughly halved peak allocation at 16,384 positions in one microbatch and increased time to target by 22.30–23.60%.

<details>
<summary><strong>More results · Identification, backward responses and exact coding</strong></summary>

- **Hand proof.** In [scalar Adam identification](EVIDENCE.md#identification), a probe specifies a gradient on a fresh copy of the same state and observes the next weight exactly. With arbitrary admissible moments, the worst-case minimum is two adaptive probes for a known clock and three for an unknown clock in a finite set of at least two possibilities. A single non-resettable run falls outside this model.
- **Conditional proof and exhaustive finite check.** For [BF16 GELU](EVIDENCE.md#backward-responses) with its output retained and any finite BF16 upstream gradient allowed, the tested CUDA implementation has up to 182 distinguishable backward responses per output, requiring eight extra bits in the worst case. [Joint storage without that output](EVIDENCE.md#backward-responses) still needs 16 bits.
- **Coding bound and construction.** [One FP32 sum of two widened finite BF16 words](EVIDENCE.md#exact-coding) has 142,800,896 possible finite output words under the stated rounding rules. Five independent results need exactly 17 bytes in a fixed-length code, down from 20 bytes. [Training costs](EVIDENCE.md#exact-coding) including encoding and decoding remain unmeasured.

</details>

## Prior work

- **Symmetry and state**　[Path-SGD](https://arxiv.org/abs/1506.02617) · [Parameter symmetries](https://arxiv.org/abs/2305.13404) · [Adam](https://arxiv.org/abs/1412.6980)
- **Functions and observations**　[Neural tangent kernel](https://arxiv.org/abs/1806.07572) · [Phase retrieval](https://arxiv.org/abs/1210.7752) · [Angular synchronization](https://arxiv.org/abs/0905.3174)
- **Spectra and control**　[Complex Momentum](https://proceedings.mlr.press/v151/lorraine22a.html) · [Transient growth](https://arxiv.org/abs/2103.08017) · [Control analysis of optimization](https://arxiv.org/abs/1408.3595)
- **Information sharing**　[Arithmetic Tensor Geometry](https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L219-L269) · [A two-reader example](EVIDENCE.md#shared-information-and-tensor-geometry)
- **Compute and memory**　[Checkmate](https://arxiv.org/abs/1910.02653) · [Selective recomputation](https://arxiv.org/abs/2205.05198) · [In-place rotation in FlashAttention](https://github.com/Dao-AILab/flash-attention/blob/main/flash_attn/layers/rotary.py)
- **Output-layer computation**　[Liger Kernel](https://arxiv.org/abs/2410.10989) · [Cut Cross-Entropy](https://arxiv.org/abs/2411.09009)
- **Optimizer memory**　[AdamW](https://arxiv.org/abs/1711.05101) · [Optimizer step in backward](https://docs.pytorch.org/tutorials/intermediate/optimizer_step_in_backward_tutorial.html) · [8-bit optimizers](https://arxiv.org/abs/2110.02861) · [ReAdam](https://arxiv.org/abs/2612.29311)

[Claims and counterexamples](EVIDENCE.md) · [Measurements and scope](REPRODUCIBILITY.md)

## Reproduction

The [public checks](REPRODUCIBILITY.md#public-checks) verify the reported arithmetic and selected bounds with the Python standard library. The [archive guide](REPRODUCIBILITY.md#archive) lists the study revisions, original commands and access requirements for the full evidence checks. The research code and run records are held separately.

## Open questions and collaboration

1. **State transport.** Does rescaling beat tuned layer-wise learning rates on new text at matched cost?
2. **Memory.** Can longer contexts and deeper networks retain both gains against an optimized output layer at matched validation quality?
3. **Feedback.** Does observing the current state improve on a preplanned schedule after observation costs? [Paired trials](EVIDENCE.md#feedback) have yet to show a stable advantage.
4. **Optimizer state.** Can a [two-step prediction bound](EVIDENCE.md#adamw-memory-staircase) guide repeated quantization when the model itself changes the next gradient?

We welcome counterexamples, independent replications and matched-budget comparisons. [research@pcag-lab.org](mailto:research@pcag-lab.org) · [Open issues](https://github.com/maomuxz/PCAG-Transformer/issues)

---

[Earlier work](REPRODUCIBILITY.md#archive) used PCAG for Per-Coordinate Adaptive Gradient. The archived implementation retains the name `PCAG-Transformer` and its experiment IDs. The early rescaling experiment E1 and the later unit-circle track are separate records.
