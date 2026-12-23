# Evidence and reproducibility

[PCAG](README.md) · [中文](README.zh.md) · [Mathematical notes](EVIDENCE.md)

This guide separates the comparisons visible in the figures from checks that require the underlying run records. The [public checks](#public-checks) work directly in this repository.

[Large-batch protocol](#large-batch-training) · [Word-level Transformer](#word-level-transformer) · [Dense MLP](#dense-mlp) · [Character model](#transformer-protocol) · [Rescaling](#exploration)

## Exploration

The intervention rescales a ReLU hidden layer's weights and bias by a positive factor and divides the next layer's weights by that factor. The experiment retains the momentum buffers. It compares the subsequent training trajectories at a fixed update count.

Panel A covers **8 scales × 30 paired seeds = 240 runs**. Each point is the mean validation cross-entropy at update 10,000. Bars are separate 95% Student intervals across seeds. The selected log scale per intervention was −0.075. Choosing the scale on these runs makes this an exploratory comparison.

<picture>
  <source media="(max-width: 640px)" srcset="docs/figures/rescaling-narrow.svg">
  <img alt="A. Mean validation losses for eight log scales. B. All 30 paired differences at the selected scale are negative." src="docs/figures/rescaling.svg" width="100%">
</picture>

## Confirmation

Panel B shows the prespecified comparison from **4 conditions × 30 new seeds = 120 runs**. Each point is a paired difference, selected intervention minus the zero-scale control. Points are sorted by difference and all 30 lie below zero. The control and intervention means were 2.134703 and 2.110932.

## Paired interval

The estimate was −0.023771 with a 95% interval of [−0.027694, −0.019848]. For the 30 paired differences, the half-width is the two-sided Student critical value at 29 degrees of freedom times the sample standard deviation of the differences divided by √30. The two studies reused the same validation text. The comparison tests new seeds at the same step, leaving elapsed time and transfer to new text open.

## Large-batch training

**Study of 23 December 2026.** We asked whether two changes could reduce both peak memory and elapsed training time at the same validation target. The [word-level Transformer](#word-level-transformer) changes the lifetime of output tensors. The [dense MLP](#dense-mlp) changes when weights are updated and how the optimizer stores history. Each comparison holds the model, inputs and validation rule fixed.

### Measurement rules

- **Training.** PyTorch 2.9.1 with CUDA 12.8, deterministic algorithms, BF16 matrix operands, FP32 parameters, cross-entropy and reference moments. AdamW uses coefficients 0.9 and 0.95, ε = 10⁻⁸ and decoupled decay 0.01.
- **Quality.** Check validation cross-entropy every four updates. Confirm at the second consecutive check at or below the target. Continue to the fixed endpoint to detect later failures. The candidate must confirm at the same step, have no additional relapses and increase loss by at most 0.001 nats at each paired check.
- **Time.** Run the same five held-out seeds in forward and reverse execution orders. For each order, divide the sum of candidate times by the sum of reference times. Subtract the ratio from one to obtain the fraction saved. The two orders are repeated measurements on the same seeds. They do not form a confidence interval.
- **Decision.** Require both synchronized wall time and CUDA event time to fall in aggregate in each order. In each order at least four of five pairs must improve on both clocks. Timing covers forward and backward computation, updates, validation and synchronization. It excludes compilation, data preparation and preloading, model initialization and final fingerprint checks.
- **Memory.** Run each path separately. Measure the peak bytes held by live allocations through the full run, including validation. The allocator's reserved pool and device-wide physical usage are separate measurements. One GiB is 2³⁰ bytes.

### Word-level Transformer

The [text corpus](https://github.com/karpathy/char-rnn/tree/master/data/tinyshakespeare) was split before building the vocabulary. The 8,191 most frequent training words and punctuation marks plus an unknown symbol gave 8,192 classes. Case was preserved. The causal model used four layers, width 128, four heads, feed-forward width 512, GELU, no dropout and untied input and output weights. There were 2,904,832 parameters. Each update supervised all 16,384 positions in 128 windows of length 128. We used a learning rate of 0.003 for 32 updates.

A single projection produces every logit. The gradient of the mean cross-entropy for each row is the softmax probability vector minus the one-hot target, divided by 16,384. After the final read of a row, the fused implementation can overwrite its BF16 logits with that gradient. This requires exclusive use of the buffer, a known upstream multiplier and no higher derivatives. The kernel is specialized to 8,192 classes.

| Output path | Peak bytes | Mean time to target in ms, forward / reverse |
|---|---:|---:|
| Full-width cross-entropy | 2,050,954,240 | 460.7240 / 460.7938 |
| Cross-entropy in blocks of 1,024 rows | 809,512,960 | 460.9273 / 458.5748 |
| Blocks with fused backward | 775,950,336 | 333.1613 / 330.4472 |
| Fused with a separate gradient buffer | 977,276,928 | 229.2727 / 230.6631 |
| Fused with in-place gradients | 719,327,744 | 231.4827 / 223.8529 |

**Outcome.** All five paths confirmed 6.75 nats at update 12. Recorded training losses, 40 validation losses and final fingerprints for weights and both moments matched. One seed exceeded the target again at update 32 on all five paths. The comparison does not check every tensor at every step.

Against full-width cross-entropy, the in-place path saved 1.24017 GiB and 49.76% / 51.42% of wall time to target. Over all 32 updates it saved 48.13% / 50.55%. Against the fused two-buffer path it saved 0.24023 GiB and was 0.96% slower in one order and 2.95% faster in the other. Quantizing the optimizer moments on this workload saved just 0.01082 GiB against its matching full-state implementation and failed the loss tolerance against native training.

[Liger Kernel](https://arxiv.org/abs/2410.10989) and [Cut Cross-Entropy](https://arxiv.org/abs/2411.09009) study ways of reducing output-layer memory. The paths above use the full projection and preserve all classes. We did not benchmark those libraries directly.

### Dense MLP

We trained a bias-free ReLU classifier with widths 2,048 → 24,576 → 2,048 → 64 and 100,794,368 trainable scalars. A fixed random projection of 128 Gaussian latent features plus independent noise generated dense inputs. The largest of the first 64 latent features determined the label. Each of 24 updates used 2,048 fresh examples, with another 2,048 held for validation. The learning rate was 0.0003. The target of 1.955007243156 nats represented 70% of the development baseline's improvement.

After a layer has produced its input gradient, the old weight has no remaining consumer in this model. Updating immediately avoids a persistent FP32 weight-gradient tensor. The uncompressed implementation follows the [fused AdamW operation order](https://github.com/pytorch/pytorch/blob/v2.9.1/aten/src/ATen/native/cuda/fused_adam_utils.cuh#L55-L75). The compressed variant stores the normalized first moment in 15 bits and the second moment's square-root scale in 17 bits. It refreshes the code after each step.

| Update path | Peak bytes | Mean time to target in ms, forward / reverse |
|---|---:|---:|
| PyTorch fused AdamW | 1,990,884,352 | 997.4886 / 984.4016 |
| In backward, two FP32 moments | 1,898,083,328 | 933.3021 / 888.1681 |
| In backward, 15 + 17 bits | 1,494,905,856 | 892.8358 / 898.4626 |

**Outcome.** The three methods confirmed at update 16 with no relapse. The uncompressed path matched the reference at all 30 validation checks and in the final fingerprints. The compressed path lowered loss at 22 checks and raised it at eight. The largest increase was 0.00059509 nats. Final mean loss changed from 0.957083 to 0.956772 and accuracy from 68.33% to 68.43%. These means do not establish a general quality improvement.

Against fused AdamW the combination saved 0.46192 GiB and 10.49% / 8.73% of time to target. Over all 24 updates it saved 10.44% / 8.55%. With the update schedule held fixed, the four bytes saved per parameter explain the entire 403,177,472-byte reduction. Compression alone saved 4.34% in one order and cost 1.16% in the other. Only three of five pairs improved on both clocks in each order.

### What changed the conclusion

**Arithmetic order.** In the original width-16,384 experiment, even the uncompressed custom optimizer increased validation loss by up to 0.0022168 nats versus PyTorch. The width-24,576 results are a follow-up on new seeds after matching native arithmetic. A further width-16,384 comparison ended before the reverse order finished and is excluded from two-order conclusions.

**Timing order.** In the follow-up, running first cost 13.26–26.57% versus running the same method and seed in the other order. Selecting one of the two orders per seed gives 32 possible paired summaries. In this post hoc sensitivity check, time savings for the compressed path ranged from 2.50% to 16.23% against fused AdamW and from −7.24% to 9.71% against immediate full-state updates. These are recombinations of existing observations.

**Transfer.** See [optimizer updates during backward](https://docs.pytorch.org/tutorials/intermediate/optimizer_step_in_backward_tutorial.html) and [block-wise optimizer quantization](https://arxiv.org/abs/2110.02861) for prior work. The experiment leaves shared weights, gradient accumulation, global clipping, distributed synchronization and skipped updates open. The [scalar prediction bound](EVIDENCE.md#adamw-memory-staircase) does not guarantee training quality for this refreshed code.

## Transformer protocol

Every update covers 16,384 supervised positions on a character-level corpus. Compare methods within a fixed hardware configuration, model, grouping of positions and quality target. Changing from one to four microbatches can change how differentials accumulate. The relevant comparison at each grouping uses the same grouping on both sides.

- **Original** uses the reference computation graph.
- **Packed** writes the gradients through rotary position encoding into the packed projection gradient.
- **Replay** retains the GELU input and recomputes its pointwise output for the backward pass.

### Timing and memory

Timing covers training and validation after compilation, graph capture and warm-up. The ranges span two execution orders. Peak differences concern allocated tensor memory for each method measured separately. They do not estimate total device occupancy. Each row uses its own paired reference.

| Microbatches | Reference | Tested path | Peak reduction | Change in time to target |
|---:|---|---|---:|---:|
| 1 | Original | Packed | 48 MiB | 15.27–15.33% less |
| 1 | Original | Packed + replay | 96 MiB | 10.41–10.99% less |
| 1 | Packed | Packed + replay | 48 MiB | 6.68–6.82% more |
| 4 | Packed | Packed + replay | 13.32 MiB | 2.47–2.79% less |

The last two comparisons isolate the effect of adding replay to the same implementation. It saved memory at both groupings, and the direction of the time effect reversed. No general speed guarantee follows.

### Quality checks

All three held-out seeds confirmed the validation target at update 48. Within the tested configurations the validation curves matched, as did sampled fingerprints of parameters, gradients and both optimizer moments. Sampling cannot certify every intermediate floating-point operation.

### Matched character-model comparisons

A later character-level study reduced the peak from 374.7964 to 342.7964 MiB by reconstructing intermediate activations. That 32 MiB reduction survived a control using the same fused forward computation. Time to target increased slightly in both orders under that control.

A separate follow-up checked validation every eight updates and required two successive losses at or below 2.69 nats. Reusing two buffers after their last read saved 1.870 MiB and 1.77% / 1.42% of GPU time to target against the existing low-memory path. Against the native path it saved 97.870 MiB and took 1.70% / 1.86% longer. Recomputing the first three feed-forward up-projections saved 48.870–49.870 MiB versus the low-memory reference at a time cost of 1.75% / 1.81%. These comparisons have their own baselines and cannot be added to the word-level results.

## Optimizer updates

On the MLP benchmark at batch size 512, sharing AdamW's clock and bias corrections saved 10.02–11.61% of warm time to target against the PyTorch 2.11 fused implementation. In the character-model comparison from that study, about 60% less optimizer time did not consistently deliver 5% less total time.

## Negative results

Removing 73 redundant directions on the image classification task increased total AdamW time by 4.43%. Block recomputation roughly halved peak allocation for 16,384 positions in one microbatch while increasing time to target by 22.30–23.60%. Both outcomes motivate comparing total cost under a common quality condition.

## Public checks

Run the following from this repository root with Python 3.12. It reads the 30 plotted points, checks the pairing summary to plotting precision, and checks the capacity calculations given the stated class counts. These checks establish internal consistency. Reproducing training or enumerating the classes needs the corresponding research artifacts.

```python
from statistics import mean, stdev
from xml.etree import ElementTree

assert (8 * 30, 4 * 30) == (240, 120)
assert round(2.110932 - 2.134703, 6) == -0.023771
for name in ("rescaling", "rescaling-narrow"):
    svg = ElementTree.parse(f"docs/figures/{name}.svg")
    # The zero line is y=108 and a loss change of -0.01 adds 42.7 units.
    delta = [(108 - float(p.get("cy"))) / 4270 for p in svg.iter()
             if p.get("class") == "ink halo"]
    assert len(delta) == 30 and max(delta) < 0
    m = mean(delta)
    h = 2.045229642 * stdev(delta) / len(delta)**0.5
    expected = (-0.023771, -0.027694, -0.019848)
    assert all(abs(x - y) < 2e-6 for x, y in zip((m, m-h, m+h), expected))
assert (182 - 1).bit_length() == 8
assert (142_800_896**5 - 1).bit_length() == 136 == 17 * 8
```

### Savings and bit bounds

This second check uses the rounded means and exact byte counts published above. It verifies the arithmetic behind the comparisons and the bit counts implied by the stated packing and covering bounds. It cannot reproduce timing or establish the underlying interval certificates.

```python
from fractions import Fraction

def compare(ref, new):
    saved = ref[0] - new[0]
    pct = [round(100 * (1 - y / x), 2) for x, y in zip(ref, new)]
    return (round(saved / 2**30, 5), *pct)

# Peak bytes and mean milliseconds to target in the two orders.
native = (2_050_954_240, 460.7240, 460.7938)
blocks = (809_512_960, 460.9273, 458.5748)
separate = (977_276_928, 229.2727, 230.6631)
in_place = (719_327_744, 231.4827, 223.8529)
fused = (1_990_884_352, 997.4886, 984.4016)
full = (1_898_083_328, 933.3021, 888.1681)
packed = (1_494_905_856, 892.8358, 898.4626)

assert compare(native, in_place) == (1.24017, 64.93, 49.76, 51.42)
assert compare(fused, packed) == (0.46192, 24.91, 10.49, 8.73)
assert full[0] - packed[0] == 4 * 100_794_368
for base, test in [(blocks, in_place), (separate, in_place),
                   (fused, full), (full, packed)]:
    print(compare(base, test))

def bits(count):
    return (count - 1).bit_length()

assert bits(67_526_862) == bits(132_550_538) == 27

def bit_bounds(tolerance):
    t = Fraction(tolerance)
    low, high = Fraction(99, 10**8), Fraction(101, 10**8)
    if not 0 < t <= high:
        raise ValueError("Outside the certified range")
    if t >= low:
        return (27, 27)
    lower = 67_459_923 * (high / t)**2
    upper = 133_622_096 * (low / t)**2
    lo = -(-lower.numerator // lower.denominator)
    hi = upper.numerator // upper.denominator
    return bits(lo), bits(hi)

for t, b in [("1e-6", 27), ("5e-7", 29), ("2.5e-7", 31)]:
    assert bit_bounds(t) == (b, b)
```

## Cover

The cover is an analytic illustration, separate from the training measurements. We consider a scalar quadratic $f(x)=\lambda x^2/2$ with the heavy-ball recurrence

$$
x_{k+1}=(1+\beta-\eta\lambda)x_k-\beta x_{k-1}.
$$

Take $r=\exp(-0.026)$, $\beta=r^2$ and $\eta\lambda=1+\beta-2r\cos\theta$. The two characteristic roots are $r\exp(\pm i\theta)$. The initial conditions $x_0=1$ and $x_{-1}=\cos(\theta)/r$ select the solution

$$
x_k(\theta)=r^k\cos(k\theta).
$$

For $j=0,\ldots,44$, set $u=j/44$ and $\theta=0.07+0.8u$ radians. These 45 modes share the same current coordinate. The curvature and the preceding coordinate vary, so the drawing does not isolate a causal effect of either one. The cover projects $(k,u,x_k)$ to $(415+655t+140u,\,93+244u-143x_k-107t)$ with $t=k/35$. The drawing samples the continuous extension at 126 evenly spaced values of $t$ from 0 to 1 and crops the result to the frame. Only integer $k$ represent optimizer updates.

## Archive

The original research archive retains the implementation name `PCAG-Transformer`. The early name Per-Coordinate Adaptive Gradient and the original experiment identifiers are preserved for traceability. This repository contains the research overview, figures and reading notes. The following IDs identify revisions in the separate archive.

| Material | Archive revision |
|---|---|
| Rescaling study, protocol audit and original terminology | `a45d4065fc71a37a9b275885d0cc0df8be73299b` |
| Unit-circle observations | `6758309d7c02b45a7357707064107ebf1e2ae631` |
| State bounds, optimizer and recomputation studies | `7d41ce850d593e35340f65ba5a3e92d265b9827b` |
| Transformer comparisons and coding counts | `b8be0a0172444cf82aa399911dacd25862295f07` |

<details>
<summary><strong>Original archive commands · requires access to the corresponding revision</strong></summary>

In the rescaling archive, use its locked uv environment and Lean toolchain. These commands recompute the rescaling summary, build the formalized results and check 19 historical evidence records. The default suite skips `check_pcag`, which requires local originals. These commands do not launch training.

```sh
uv run --isolated --frozen --only-group numerical python -B tools/gsod/check_e.py
lake build
uv run --isolated --frozen --only-group numerical python -B tools/gsod/check_all.py
```

For the Transformer comparison, run the following from the root of the matching archive revision with Python 3.12 and its numerical records. A GPU and the training corpus are unnecessary for this step.

```sh
python -B experiments/v2026.12.22/codex/r9/gpu/records.py
```

</details>

For a replication question, specify the claim, revision and comparison of interest in an email to [research@pcag-lab.org](mailto:research@pcag-lab.org).
